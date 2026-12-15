
import json
import urllib.error
import urllib.request
from urllib.parse import quote

from django.conf import settings

class AIServiceError(Exception):
    """Raised when the AI service cannot generate a response."""

def generate_ai_response(
    messages,
    *,
    system_instruction=None,
    temperature=0.7,
    max_output_tokens=2048,
    response_mime_type=None,
):
    """
    Generate an AI response using the Google Gemini API.

    Optional parameters allow different AI tasks to customize
    their system instructions, output length and response format.

    Existing calls using generate_ai_response(messages)
    will continue working.
    """

    api_key = getattr(settings, "GEMINI_API_KEY", None)

    if not api_key:
        raise AIServiceError(
            "Gemini API is not configured. "
            "Add GEMINI_API_KEY to your environment."
        )

    model = getattr(
        settings,
        "GEMINI_MODEL",
        "gemini-2.5-flash-lite"
    )

    # Convert messages into Gemini format.

    contents = []

    for message in messages:

        role = message.get("role")
        content = message.get("content")

        if role not in ["user", "assistant"]:
            raise AIServiceError(
                "Invalid conversation message role."
            )

        if not isinstance(content, str) or not content.strip():
            continue

        gemini_role = (
            "model" if role == "assistant" else "user"
        )

        contents.append({
            "role": gemini_role,
            "parts": [
                {"text": content}
            ]
        })

    if not contents:
        raise AIServiceError(
            "No valid messages were provided."
        )

    # Default system instruction for normal AI chat.

    if system_instruction is None:
        system_instruction = (
            "You are StudyMate AI, a helpful educational "
            "assistant. Help students understand concepts, "
            "prepare for exams, summarize topics and improve "
            "their learning. Give clear, accurate and "
            "easy-to-understand answers."
        )

    # Build Gemini request payload.

    payload = {
        "systemInstruction": {
            "parts": [
                {"text": system_instruction}
            ]
        },
        "contents": contents,
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": max_output_tokens,
        }
    }

    # Optional JSON response mode.

    if response_mime_type:
        payload["generationConfig"]["responseMimeType"] = (
            response_mime_type
        )

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{quote(model, safe='')}:generateContent"
    )

    request = urllib.request.Request(
        url=url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "x-goog-api-key": api_key,
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:

        with urllib.request.urlopen(
            request,
            timeout=90
        ) as response:

            result = json.loads(
                response.read().decode("utf-8")
            )

        candidates = result.get("candidates", [])

        if not candidates:
            raise AIServiceError(
                "Gemini did not return a response. "
                "The request may have been blocked by a safety filter."
            )

        candidate = candidates[0]

        finish_reason = candidate.get("finishReason")

        if finish_reason == "MAX_TOKENS":
            raise AIServiceError(
                "Gemini response was too long and got truncated. "
                "Try generating fewer questions."
            )

        parts = candidate.get(
            "content", {}
        ).get("parts", [])

        answer = "".join(
            part.get("text", "")
            for part in parts
        )

        if not answer.strip():
            raise AIServiceError(
                "Gemini returned an empty response."
            )

        return answer.strip()

    except urllib.error.HTTPError as error:

        try:
            error_data = json.loads(
                error.read().decode("utf-8")
            )

            error_message = error_data.get(
                "error", {}
            ).get(
                "message",
                "Unknown Gemini API error."
            )

        except (ValueError, AttributeError):
            error_message = "Unable to read the provider error."

        raise AIServiceError(
            f"Gemini API error ({error.code}): {error_message}"
        ) from error

    except (urllib.error.URLError, TimeoutError) as error:

        raise AIServiceError(
            "Could not connect to Gemini. Please try again."
        ) from error

    except (KeyError, IndexError, TypeError, ValueError) as error:

        raise AIServiceError(
            "Invalid response received from Gemini."
        ) from error