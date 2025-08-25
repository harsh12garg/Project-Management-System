import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
class TestAuth:
    """Test authentication endpoints."""
    
    async def test_register_user(self, async_client: AsyncClient, test_user_data):
        """Test user registration."""
        response = await async_client.post("/api/auth/register", json=test_user_data)
        assert response.status_code == 201
        data = response.json()
        assert data["email"] == test_user_data["email"]
        assert data["full_name"] == test_user_data["full_name"]
        assert "id" in data
        assert "password" not in data
    
    async def test_register_duplicate_email(self, async_client: AsyncClient, test_user_data):
        """Test registration with duplicate email fails."""
        # Register first user
        await async_client.post("/api/auth/register", json=test_user_data)
        
        # Try to register with same email
        response = await async_client.post("/api/auth/register", json=test_user_data)
        assert response.status_code == 400
        assert "already registered" in response.json()["detail"]
    
    async def test_login_success(self, async_client: AsyncClient, test_user_data):
        """Test successful login."""
        # Register user first
        await async_client.post("/api/auth/register", json=test_user_data)
        
        # Login
        login_data = {
            "username": test_user_data["email"],
            "password": test_user_data["password"]
        }
        response = await async_client.post("/api/auth/login", data=login_data)
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
    
    async def test_login_invalid_credentials(self, async_client: AsyncClient):
        """Test login with invalid credentials."""
        login_data = {
            "username": "nonexistent@example.com",
            "password": "wrongpassword"
        }
        response = await async_client.post("/api/auth/login", data=login_data)
        assert response.status_code == 401
        assert "Incorrect email or password" in response.json()["detail"]
    
    async def test_verify_token_valid(self, async_client: AsyncClient, test_user_data):
        """Test token verification with valid token."""
        # Register and login
        await async_client.post("/api/auth/register", json=test_user_data)
        login_data = {
            "username": test_user_data["email"],
            "password": test_user_data["password"]
        }
        login_response = await async_client.post("/api/auth/login", data=login_data)
        token = login_response.json()["access_token"]
        
        # Verify token
        headers = {"Authorization": f"Bearer {token}"}
        response = await async_client.get("/api/auth/verify", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == test_user_data["email"]
    
    async def test_verify_token_invalid(self, async_client: AsyncClient):
        """Test token verification with invalid token."""
        headers = {"Authorization": "Bearer invalid_token"}
        response = await async_client.get("/api/auth/verify", headers=headers)
        assert response.status_code == 401