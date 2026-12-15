
from django.contrib.auth.models import User
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase

from .models import Note


class NoteAPITestCase(APITestCase):

    def setUp(self):
        # Create two users
        self.user = User.objects.create_user(
            username="student1",
            email="student1@example.com",
            password="TestPassword123!"
        )

        self.other_user = User.objects.create_user(
            username="student2",
            email="student2@example.com",
            password="TestPassword123!"
        )

        # Authenticate the first user
        self.client.force_authenticate(user=self.user)

        # API URLs
        self.note_list_url = "/api/notes/"

        self.note = Note.objects.create(
            user=self.user,
            title="Python Interview Notes",
            content="Learn Python, Django and REST APIs."
        )

        self.note_detail_url = f"/api/notes/{self.note.id}/"

    # TEST 1: Create a note
    def test_create_note(self):
        data = {
            "title": "Django Testing",
            "content": "Learn Django unit testing."
        }

        response = self.client.post(
            self.note_list_url,
            data,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        self.assertEqual(
            Note.objects.filter(user=self.user).count(),
            2
        )

        self.assertEqual(
            response.data["title"],
            "Django Testing"
        )

    # TEST 2: Retrieve all notes belonging to the user
    def test_list_notes(self):
        response = self.client.get(self.note_list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(len(response.data), 1)

        self.assertEqual(
            response.data[0]["title"],
            "Python Interview Notes"
        )

    # TEST 3: Retrieve one note
    def test_retrieve_note(self):
        response = self.client.get(self.note_detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            response.data["title"],
            "Python Interview Notes"
        )

    # TEST 4: Update a note
    def test_update_note(self):
        data = {
            "title": "Updated Python Notes",
            "content": "Updated Django REST Framework content."
        }

        response = self.client.put(
            self.note_detail_url,
            data,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.note.refresh_from_db()

        self.assertEqual(
            self.note.title,
            "Updated Python Notes"
        )

    # TEST 5: Partially update a note
    def test_partial_update_note(self):
        data = {
            "title": "Partially Updated Notes"
        }

        response = self.client.patch(
            self.note_detail_url,
            data,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.note.refresh_from_db()

        self.assertEqual(
            self.note.title,
            "Partially Updated Notes"
        )

    # TEST 6: Delete a note
    def test_delete_note(self):
        response = self.client.delete(self.note_detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT
        )

        self.assertFalse(
            Note.objects.filter(id=self.note.id).exists()
        )

    # TEST 7: Prevent unauthenticated access
    def test_unauthenticated_user_cannot_access_notes(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(self.note_list_url)

        self.assertIn(
            response.status_code,
            [
                status.HTTP_401_UNAUTHORIZED,
                status.HTTP_403_FORBIDDEN
            ]
        )

    # TEST 8: Prevent access to another user's note
    def test_user_cannot_access_another_users_note(self):
        other_note = Note.objects.create(
            user=self.other_user,
            title="Private Note",
            content="This belongs to another user."
        )

        response = self.client.get(
            f"/api/notes/{other_note.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND
        )

    # TEST 9: User should only see their own notes
    def test_user_only_sees_own_notes(self):
        Note.objects.create(
            user=self.other_user,
            title="Another User Note",
            content="Private content."
        )

        response = self.client.get(self.note_list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(len(response.data), 1)
