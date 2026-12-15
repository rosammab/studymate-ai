
from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsQuizOwnerOrReadOnly(BasePermission):
    """
    Allow read-only access.
    Only the quiz owner can modify the quiz.
    """

    def has_object_permission(self, request, view, obj):

        if request.method in SAFE_METHODS:
            return True

        return obj.user == request.user


class IsQuestionOwnerOrReadOnly(BasePermission):
    """
    Allow read-only access.
    Only the owner of the parent quiz can modify questions.
    """

    def has_object_permission(self, request, view, obj):

        if request.method in SAFE_METHODS:
            return True

        return obj.quiz.user == request.user


class IsOptionOwnerOrReadOnly(BasePermission):
    """
    Allow read-only access.
    Only the owner of the parent quiz can modify options.
    """

    def has_object_permission(self, request, view, obj):

        if request.method in SAFE_METHODS:
            return True

        return obj.question.quiz.user == request.user
