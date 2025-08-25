import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
class TestProjects:
    """Test project endpoints."""
    
    async def test_create_project(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test project creation."""
        # Register user first
        await async_client.post("/api/auth/register", json=test_user_data)
        
        project_data = {
            "name": "Test Project",
            "description": "A test project",
            "status": "active"
        }
        
        response = await async_client.post(
            "/api/projects/", 
            json=project_data, 
            headers=auth_headers
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == project_data["name"]
        assert data["description"] == project_data["description"]
        assert data["status"] == project_data["status"]
        assert "id" in data
    
    async def test_get_projects(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test getting user projects."""
        # Register user
        await async_client.post("/api/auth/register", json=test_user_data)
        
        # Create a project
        project_data = {
            "name": "Test Project",
            "description": "A test project",
            "status": "active"
        }
        await async_client.post("/api/projects/", json=project_data, headers=auth_headers)
        
        # Get projects
        response = await async_client.get("/api/projects/", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["name"] == project_data["name"]
    
    async def test_get_project_by_id(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test getting a specific project."""
        # Register user
        await async_client.post("/api/auth/register", json=test_user_data)
        
        # Create a project
        project_data = {
            "name": "Test Project",
            "description": "A test project",
            "status": "active"
        }
        create_response = await async_client.post(
            "/api/projects/", 
            json=project_data, 
            headers=auth_headers
        )
        project_id = create_response.json()["id"]
        
        # Get specific project
        response = await async_client.get(f"/api/projects/{project_id}", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == project_data["name"]
        assert data["id"] == project_id
    
    async def test_update_project(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test updating a project."""
        # Register user
        await async_client.post("/api/auth/register", json=test_user_data)
        
        # Create a project
        project_data = {
            "name": "Test Project",
            "description": "A test project",
            "status": "active"
        }
        create_response = await async_client.post(
            "/api/projects/", 
            json=project_data, 
            headers=auth_headers
        )
        project_id = create_response.json()["id"]
        
        # Update project
        update_data = {
            "name": "Updated Project",
            "description": "Updated description",
            "status": "completed"
        }
        response = await async_client.put(
            f"/api/projects/{project_id}", 
            json=update_data, 
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == update_data["name"]
        assert data["description"] == update_data["description"]
        assert data["status"] == update_data["status"]
    
    async def test_delete_project(self, async_client: AsyncClient, test_user_data, auth_headers):
        """Test deleting a project."""
        # Register user
        await async_client.post("/api/auth/register", json=test_user_data)
        
        # Create a project
        project_data = {
            "name": "Test Project",
            "description": "A test project",
            "status": "active"
        }
        create_response = await async_client.post(
            "/api/projects/", 
            json=project_data, 
            headers=auth_headers
        )
        project_id = create_response.json()["id"]
        
        # Delete project
        response = await async_client.delete(f"/api/projects/{project_id}", headers=auth_headers)
        assert response.status_code == 204
        
        # Verify project is deleted
        get_response = await async_client.get(f"/api/projects/{project_id}", headers=auth_headers)
        assert get_response.status_code == 404
    
    async def test_unauthorized_access(self, async_client: AsyncClient):
        """Test unauthorized access to projects."""
        response = await async_client.get("/api/projects/")
        assert response.status_code == 401