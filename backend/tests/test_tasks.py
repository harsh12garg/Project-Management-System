import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
class TestTasks:
    """Test task endpoints."""
    
    async def setup_project(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Helper to create a project for testing tasks."""
        await async_client.post("/api/auth/register", json=test_user_data)
        
        project_data = {
            "name": "Test Project",
            "description": "A test project",
            "status": "active"
        }
        response = await async_client.post("/api/projects/", json=project_data, headers=auth_headers)
        return response.json()["id"]
    
    async def test_create_task(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test task creation."""
        project_id = await self.setup_project(async_client, test_user_data, auth_headers)
        
        task_data = {
            "title": "Test Task",
            "description": "A test task",
            "status": "todo",
            "priority": "medium",
            "project_id": project_id
        }
        
        response = await async_client.post("/api/tasks/", json=task_data, headers=auth_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["title"] == task_data["title"]
        assert data["description"] == task_data["description"]
        assert data["status"] == task_data["status"]
        assert data["priority"] == task_data["priority"]
        assert data["project_id"] == project_id
        assert "id" in data
    
    async def test_get_tasks_by_project(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test getting tasks for a project."""
        project_id = await self.setup_project(async_client, test_user_data, auth_headers)
        
        # Create multiple tasks
        task_data_1 = {
            "title": "Task 1",
            "description": "First task",
            "status": "todo",
            "priority": "high",
            "project_id": project_id
        }
        task_data_2 = {
            "title": "Task 2",
            "description": "Second task",
            "status": "in_progress",
            "priority": "low",
            "project_id": project_id
        }
        
        await async_client.post("/api/tasks/", json=task_data_1, headers=auth_headers)
        await async_client.post("/api/tasks/", json=task_data_2, headers=auth_headers)
        
        # Get tasks for project
        response = await async_client.get(f"/api/tasks/project/{project_id}", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        
        # Check that both tasks are returned
        titles = [task["title"] for task in data]
        assert "Task 1" in titles
        assert "Task 2" in titles
    
    async def test_update_task_status(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test updating task status."""
        project_id = await self.setup_project(async_client, test_user_data, auth_headers)
        
        # Create a task
        task_data = {
            "title": "Test Task",
            "description": "A test task",
            "status": "todo",
            "priority": "medium",
            "project_id": project_id
        }
        create_response = await async_client.post("/api/tasks/", json=task_data, headers=auth_headers)
        task_id = create_response.json()["id"]
        
        # Update task status
        update_data = {"status": "in_progress"}
        response = await async_client.patch(
            f"/api/tasks/{task_id}/status", 
            json=update_data, 
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "in_progress"
    
    async def test_get_kanban_board(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test getting Kanban board data."""
        project_id = await self.setup_project(async_client, test_user_data, auth_headers)
        
        # Create tasks with different statuses
        tasks_data = [
            {"title": "Todo Task", "status": "todo", "priority": "high", "project_id": project_id},
            {"title": "Progress Task", "status": "in_progress", "priority": "medium", "project_id": project_id},
            {"title": "Done Task", "status": "done", "priority": "low", "project_id": project_id},
        ]
        
        for task_data in tasks_data:
            await async_client.post("/api/tasks/", json=task_data, headers=auth_headers)
        
        # Get Kanban board
        response = await async_client.get(f"/api/tasks/kanban/{project_id}", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        
        # Check that we have the expected columns
        assert "todo" in data
        assert "in_progress" in data
        assert "done" in data
        
        # Check that tasks are in correct columns
        assert len(data["todo"]) == 1
        assert len(data["in_progress"]) == 1
        assert len(data["done"]) == 1
        
        assert data["todo"][0]["title"] == "Todo Task"
        assert data["in_progress"][0]["title"] == "Progress Task"
        assert data["done"][0]["title"] == "Done Task"
    
    async def test_delete_task(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test deleting a task."""
        project_id = await self.setup_project(async_client, test_user_data, auth_headers)
        
        # Create a task
        task_data = {
            "title": "Test Task",
            "description": "A test task",
            "status": "todo",
            "priority": "medium",
            "project_id": project_id
        }
        create_response = await async_client.post("/api/tasks/", json=task_data, headers=auth_headers)
        task_id = create_response.json()["id"]
        
        # Delete task
        response = await async_client.delete(f"/api/tasks/{task_id}", headers=auth_headers)
        assert response.status_code == 204
        
        # Verify task is deleted by checking project tasks
        get_response = await async_client.get(f"/api/tasks/project/{project_id}", headers=auth_headers)
        assert get_response.status_code == 200
        assert len(get_response.json()) == 0
    
    async def test_unauthorized_task_access(self, async_client: AsyncClient):
        """Test unauthorized access to tasks."""
        response = await async_client.get("/api/tasks/project/1")
        assert response.status_code == 401