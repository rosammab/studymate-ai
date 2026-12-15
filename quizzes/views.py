
from django.db import transaction
from django.shortcuts import get_object_or_404


from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from progress.services import create_study_activity
from notifications.services import create_user_notification

from .models import (
    Quiz,
    Question,
    QuizOption,
    QuizAttempt,
    QuizAnswer,
)

from .serializers import (
    QuizSerializer,
    QuizDetailSerializer,
    QuestionSerializer,
    QuizOptionSerializer,
    QuizAttemptSerializer,
    QuizSubmissionSerializer,
)
from ai_assistant.services import (
    generate_ai_response,
    AIServiceError,
)
import json
from documents.models import StudyDocument


# -----------------------------------
# Quiz List and Create
# GET  /api/quizzes/
# POST /api/quizzes/
# -----------------------------------

class QuizListCreateAPIView(generics.ListCreateAPIView):

    serializer_class = QuizSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Quiz.objects.filter(
            user=self.request.user
        ).prefetch_related("questions")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

# -----------------------------------
# Quiz Retrieve, Update and Delete
# GET    /api/quizzes/<pk>/
# PATCH  /api/quizzes/<pk>/
# DELETE /api/quizzes/<pk>/
# -----------------------------------

class QuizDetailAPIView(generics.RetrieveUpdateDestroyAPIView):

    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Quiz.objects.filter(
            user=self.request.user
        ).prefetch_related(
            "questions__options"
        )

    def get_serializer_class(self):

        if self.request.method == "GET":
            return QuizDetailSerializer

        return QuizSerializer

# -----------------------------------
# List Questions
# GET /api/quizzes/<quiz_id>/questions/
# -----------------------------------

class QuestionListAPIView(generics.ListAPIView):

    serializer_class = QuestionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Question.objects.filter(
            quiz__user=self.request.user,
            quiz_id=self.kwargs["quiz_id"]
        ).prefetch_related("options")

# -----------------------------------
# Create Question
# POST /api/quizzes/<quiz_id>/questions/create/
# -----------------------------------

class QuestionCreateAPIView(generics.CreateAPIView):

    serializer_class = QuestionSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):

        quiz = get_object_or_404(
            Quiz,
            id=self.kwargs["quiz_id"],
            user=self.request.user
        )

        serializer.save(quiz=quiz)

# -----------------------------------
# Create Quiz Option
# POST /api/quizzes/questions/<question_id>/options/create/
# -----------------------------------

class QuizOptionCreateAPIView(generics.CreateAPIView):

    serializer_class = QuizOptionSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):

        question = get_object_or_404(
            Question,
            id=self.kwargs["question_id"],
            quiz__user=self.request.user
        )

        serializer.save(question=question)

# -----------------------------------
# Submit Quiz
# POST /api/quizzes/<quiz_id>/submit/
# -----------------------------------

class QuizSubmitAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, quiz_id):

        # 1. Validate submitted answers

        submission_serializer = QuizSubmissionSerializer(
            data=request.data
        )

        submission_serializer.is_valid(
            raise_exception=True
        )

        answers = submission_serializer.validated_data["answers"]

        # 2. Get quiz belonging to logged-in user

        quiz = get_object_or_404(
            Quiz.objects.prefetch_related("questions__options"),
            id=quiz_id,
            user=request.user
        )

        # 3. Retrieve all quiz questions and options

        questions = {
            question.id: question
            for question in quiz.questions.all()
        }

        if not questions:

            return Response(
                {
                    "error": "This quiz has no questions."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # 4. Validate question and option ownership

        submitted_answers = {}

        for answer in answers:

            question_id = answer["question"]
            option_id = answer.get("selected_option")

            if question_id not in questions:

                return Response(
                    {
                        "error": "Invalid question ID."
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            question = questions[question_id]

            if option_id is None:

                submitted_answers[question_id] = None
                continue

            selected_option = next(
                (
                    option
                    for option in question.options.all()
                    if option.id == option_id
                ),
                None
            )

            if selected_option is None:

                return Response(
                    {
                        "error": (
                            "Selected option does not belong "
                            "to this question."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            submitted_answers[question_id] = selected_option

        # 5. Calculate score

        score = 0

        total_marks = sum(
            question.marks
            for question in questions.values()
        )

        for question_id, selected_option in submitted_answers.items():

            if selected_option and selected_option.is_correct:

                score += questions[question_id].marks

        correct_answers = sum(
            1
            for option in submitted_answers.values()
            if option and option.is_correct
        )

        total_questions = len(questions)

        percentage = (
            round((score / total_marks) * 100, 2)
            if total_marks > 0
            else 0
        )

        # 6. Save attempt, answers, progress and notification

        with transaction.atomic():

            attempt = QuizAttempt.objects.create(
                user=request.user,
                quiz=quiz,
                score=score,
                total_marks=total_marks
            )

            answer_objects = []

            # Save an answer record for every question.
            # Questions not answered are stored with selected_option=None.

            for question_id, question in questions.items():

                selected_option = submitted_answers.get(question_id)

                answer_objects.append(
                    QuizAnswer(
                        attempt=attempt,
                        question=question,
                        selected_option=selected_option,
                        is_correct=(
                            selected_option.is_correct
                            if selected_option
                            else False
                        )
                    )
                )

            QuizAnswer.objects.bulk_create(answer_objects)

            # Update progress

            create_study_activity(
                user=request.user,
                activity_type="quiz",
                count=1,
                duration_minutes=0
            )

            # Create notification

            create_user_notification(
                user=request.user,
                title="Quiz Completed",
                message=(
                    f"You completed the quiz: {quiz.title}. "
                    f"Your score is {score}/{total_marks}."
                ),
                notification_type="quiz"
            )

        # 7. Return result

        return Response(
            {
                "message": "Quiz submitted successfully.",
                "attempt_id": attempt.id,
                "quiz_id": quiz.id,
                "quiz_title": quiz.title,
                "score": score,
                "total_marks": total_marks,
                "percentage": percentage,
                "correct_answers": correct_answers,
                "total_questions": total_questions,
                "progress_updated": True,
                "notification_created": True
            },
            status=status.HTTP_201_CREATED
        )

# -----------------------------------
# Quiz Attempt List
# GET /api/quizzes/attempts/
# -----------------------------------

class QuizAttemptListAPIView(generics.ListAPIView):

    serializer_class = QuizAttemptSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        queryset = QuizAttempt.objects.filter(
            user=self.request.user
        ).select_related(
            "quiz"
        ).prefetch_related(
            "answers__question",
            "answers__selected_option"
        )

        quiz_id = self.request.query_params.get("quiz")

        if quiz_id:
            queryset = queryset.filter(
                quiz_id=quiz_id
            )

        return queryset

# -----------------------------------
# Quiz Attempt Detail
# GET /api/quizzes/attempts/<pk>/
# -----------------------------------

class QuizAttemptDetailAPIView(generics.RetrieveAPIView):

    serializer_class = QuizAttemptSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        return QuizAttempt.objects.filter(
            user=self.request.user
        ).select_related(
            "quiz"
        ).prefetch_related(
            "answers__question",
            "answers__selected_option"
        )
    

# -----------------------------------
# AI Quiz Generation
# POST /api/quizzes/generate-ai/
# -----------------------------------

class AIQuizGenerateAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        # -----------------------------------
        # 1. Get request data
        # -----------------------------------

        document_id = request.data.get("document_id")
        question_count = request.data.get("question_count", 5)
        difficulty = request.data.get("difficulty", "medium")
        action = request.data.get("action", "preview")
        questions_data = request.data.get("questions")

        # -----------------------------------
        # 2. Validate document ID
        # -----------------------------------

        if not document_id:
            return Response(
                {"error": "Please select a study document."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # -----------------------------------
        # 3. Validate question count
        # -----------------------------------

        try:
            question_count = int(question_count)
        except (TypeError, ValueError):
            return Response(
                {"error": "Question count must be a number."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not 1 <= question_count <= 20:
            return Response(
                {"error": "Question count must be between 1 and 20."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # -----------------------------------
        # 4. Validate difficulty
        # -----------------------------------

        if difficulty not in ["easy", "medium", "hard"]:
            return Response(
                {
                    "error": "Difficulty must be easy, medium, or hard."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # -----------------------------------
        # 5. Validate action
        # -----------------------------------

        if action not in ["preview", "save"]:
            return Response(
                {
                    "error": "Invalid action. Use preview or save."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # -----------------------------------
        # 6. Get user's document
        # -----------------------------------

        document = get_object_or_404(
            StudyDocument,
            id=document_id,
            user=request.user
        )

        if document.status != "completed":
            return Response(
                {
                    "error": (
                        "The document has not been processed successfully."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        document_text = (document.extracted_text or "").strip()

        if not document_text:
            return Response(
                {
                    "error": "No extracted text found in this document."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # ===================================
        # ACTION 1: PREVIEW
        # ===================================

        if action == "preview":

            # -----------------------------------
            # 7. Prepare AI prompt
            # -----------------------------------

            
            prompt = f"""
            You are an expert educational quiz generator.

            Generate exactly {question_count} multiple-choice questions
            from the following study material.

            Difficulty: {difficulty}

            REQUIREMENTS:

            1. Generate exactly {question_count} questions.
            2. Each question must have exactly four options.
            3. Each question must have exactly ONE correct answer.
            4. Questions must be based strictly on the study material.
            5. Include a clear explanation for every correct answer.
            6. Avoid duplicate questions.
            7. Do not invent unsupported information.
            8. Each question must have 1 mark.
            9. Keep questions clear and understandable.

            CORRECT ANSWER VALIDATION:

            1. Determine the factually correct answer before generating
            the four options.
            2. Set is_correct=true ONLY for the correct option.
            3. Set is_correct=false for all other three options.
            4. Verify the answer against the study material.
            5. The explanation must clearly support the correct option.
            6. Never randomly select the correct option.
            7. Check that the question, correct option and explanation
            are consistent.
            8. If the material does not contain enough information
            to create a reliable question, do not create that question.

            Return valid JSON only, using this exact structure:

            {{
                "questions": [
                    {{
                        "question_text": "Question here",
                        "marks": 1,
                        "explanation": "Explanation here",
                        "options": [
                            {{
                                "option_text": "Option A",
                                "is_correct": false
                            }},
                            {{
                                "option_text": "Option B",
                                "is_correct": true
                            }},
                            {{
                                "option_text": "Option C",
                                "is_correct": false
                            }},
                            {{
                                "option_text": "Option D",
                                "is_correct": false
                            }}
                        ]
                    }}
                ]
            }}

            Before returning the JSON, verify:
            - Exactly four options per question.
            - Exactly one correct answer.
            - Explanation agrees with the correct answer.
            - No duplicate questions.
            - All questions are supported by the study material.

            STUDY MATERIAL:

{document_text[:30000]}
"""

            # -----------------------------------
            # 8. Generate questions using Gemini
            # -----------------------------------

            try:

                ai_response = generate_ai_response(
                    messages=[
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    system_instruction=(
                        "You are an expert educational assessment generator. "
                        "Generate accurate multiple-choice questions strictly "
                        "from the supplied study material. Follow the requested "
                        "JSON structure and do not include additional text."
                    ),
                    temperature=0.2,
                    max_output_tokens=8192,
                    response_mime_type="application/json"
                )

                generated_data = json.loads(ai_response)

            except AIServiceError as error:

                return Response(
                    {
                        "error": str(error)
                    },
                    status=status.HTTP_502_BAD_GATEWAY
                )

            except json.JSONDecodeError:

                return Response(
                    {
                        "error": (
                            "AI returned an invalid JSON response. "
                            "Please try generating again."
                        )
                    },
                    status=status.HTTP_502_BAD_GATEWAY
                )

            # -----------------------------------
            # 9. Validate AI response structure
            # -----------------------------------

            if not isinstance(generated_data, dict):
                return Response(
                    {"error": "Invalid AI response format."},
                    status=status.HTTP_502_BAD_GATEWAY
                )

            generated_questions = generated_data.get("questions")

            if not isinstance(generated_questions, list):
                return Response(
                    {"error": "AI response does not contain valid questions."},
                    status=status.HTTP_502_BAD_GATEWAY
                )

            if len(generated_questions) != question_count:
                return Response(
                    {
                        "error": (
                            f"AI generated {len(generated_questions)} "
                            f"questions instead of {question_count}. "
                            "Please try again."
                        )
                    },
                    status=status.HTTP_502_BAD_GATEWAY
                )

            # -----------------------------------
            # 10. Validate every generated question
            # -----------------------------------

            for index, question in enumerate(generated_questions):

                if not isinstance(question, dict):
                    return Response(
                        {
                            "error": (
                                f"Invalid question at position {index + 1}."
                            )
                        },
                        status=status.HTTP_502_BAD_GATEWAY
                    )

                question_text = question.get("question_text")
                options = question.get("options")
                explanation = question.get("explanation", "")

                if (
                    not isinstance(question_text, str)
                    or not question_text.strip()
                    or len(question_text) > 20000
                ):
                    return Response(
                        {
                            "error": (
                                f"Question {index + 1} has invalid text."
                            )
                        },
                        status=status.HTTP_502_BAD_GATEWAY
                    )

                if not isinstance(options, list) or len(options) != 4:
                    return Response(
                        {
                            "error": (
                                f"Question {index + 1} must have four options."
                            )
                        },
                        status=status.HTTP_502_BAD_GATEWAY
                    )

                if not isinstance(explanation, str):
                    return Response(
                        {
                            "error": (
                                f"Question {index + 1} has an invalid explanation."
                            )
                        },
                        status=status.HTTP_502_BAD_GATEWAY
                    )

                for option in options:

                    if not isinstance(option, dict):
                        return Response(
                            {
                                "error": (
                                    f"Question {index + 1} has invalid options."
                                )
                            },
                            status=status.HTTP_502_BAD_GATEWAY
                        )

                    option_text = option.get("option_text")
                    is_correct = option.get("is_correct")

                    if (
                        not isinstance(option_text, str)
                        or not option_text.strip()
                        or len(option_text) > 500
                        or not isinstance(is_correct, bool)
                    ):
                        return Response(
                            {
                                "error": (
                                    f"Question {index + 1} has invalid options."
                                )
                            },
                            status=status.HTTP_502_BAD_GATEWAY
                        )

                correct_count = sum(
                    1 for option in options
                    if option["is_correct"] is True
                )

                if correct_count != 1:
                    return Response(
                        {
                            "error": (
                                f"Question {index + 1} must have "
                                "exactly one correct option."
                            )
                        },
                        status=status.HTTP_502_BAD_GATEWAY
                    )

                # Normalize generated question data

                question["question_text"] = question_text.strip()
                question["explanation"] = explanation.strip()
                question["marks"] = 1

                for option in options:
                    option["option_text"] = option["option_text"].strip()

            # -----------------------------------
            # 11. Return preview
            # -----------------------------------

            return Response(
                {
                    "message": "AI quiz generated successfully.",
                    "action": "preview",
                    "document_id": document.id,
                    "document_title": document.title,
                    "difficulty": difficulty,
                    "question_count": len(generated_questions),
                    "questions": generated_questions
                },
                status=status.HTTP_200_OK
            )

        # ===================================
        # ACTION 2: SAVE APPROVED QUIZ
        # ===================================

        elif action == "save":

            # -----------------------------------
            # 12. Validate submitted questions
            # -----------------------------------

            if not isinstance(questions_data, list):
                return Response(
                    {
                        "error": "Please provide the approved questions."
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            if not 1 <= len(questions_data) <= 20:
                return Response(
                    {
                        "error": "Quiz must contain between 1 and 20 questions."
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            for index, question in enumerate(questions_data):

                if not isinstance(question, dict):
                    return Response(
                        {
                            "error": f"Invalid question at position {index + 1}."
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                question_text = question.get("question_text")
                options = question.get("options")
                explanation = question.get("explanation", "")

                if (
                    not isinstance(question_text, str)
                    or not question_text.strip()
                    or len(question_text) > 20000
                ):
                    return Response(
                        {
                            "error": f"Question {index + 1} has invalid text."
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                if (
                    not isinstance(explanation, str)
                    or len(explanation) > 50000
                ):
                    return Response(
                        {
                            "error": f"Question {index + 1} has invalid explanation."
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                if not isinstance(options, list) or len(options) != 4:
                    return Response(
                        {
                            "error": (
                                f"Question {index + 1} must have four options."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                for option in options:

                    if not isinstance(option, dict):
                        return Response(
                            {
                                "error": f"Question {index + 1} has invalid options."
                            },
                            status=status.HTTP_400_BAD_REQUEST
                        )

                    option_text = option.get("option_text")
                    is_correct = option.get("is_correct")

                    if (
                        not isinstance(option_text, str)
                        or not option_text.strip()
                        or len(option_text) > 500
                        or not isinstance(is_correct, bool)
                    ):
                        return Response(
                            {
                                "error": f"Question {index + 1} has invalid options."
                            },
                            status=status.HTTP_400_BAD_REQUEST
                        )

                correct_count = sum(
                    1 for option in options
                    if option["is_correct"] is True
                )

                if correct_count != 1:
                    return Response(
                        {
                            "error": (
                                f"Question {index + 1} must have "
                                "exactly one correct option."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

            # -----------------------------------
            # 13. Save quiz and questions
            # -----------------------------------

            with transaction.atomic():

                quiz = Quiz.objects.create(
                    user=request.user,
                    title=f"{document.title} - AI Quiz",
                    description=(
                        f"AI-generated quiz based on {document.title}."
                    ),
                    creation_type="ai",
                    source_document=document,
                    difficulty=difficulty
                )

                for question_data in questions_data:

                    question = Question.objects.create(
                        quiz=quiz,
                        question_text=question_data["question_text"].strip(),
                        explanation=question_data.get(
                            "explanation", ""
                        ).strip(),
                        marks=1
                    )

                    option_objects = [
                        QuizOption(
                            question=question,
                            option_text=option["option_text"].strip(),
                            is_correct=option["is_correct"]
                        )
                        for option in question_data["options"]
                    ]

                    QuizOption.objects.bulk_create(option_objects)

            # -----------------------------------
            # 14. Return saved quiz response
            # -----------------------------------

            return Response(
                {
                    "message": "AI quiz saved successfully.",
                    "quiz_id": quiz.id,
                    "title": quiz.title,
                    "creation_type": quiz.creation_type,
                    "source_document": document.id,
                    "difficulty": quiz.difficulty,
                    "question_count": len(questions_data)
                },
                status=status.HTTP_201_CREATED
            )
