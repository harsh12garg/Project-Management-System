# TaskFlow - Project & Task Management Tool

A full-featured project management tool that allows users and teams to create projects, manage tasks, assign members, and track progress in a Kanban-style board.

## Features

- **Dashboard & Navigation**: Modern, responsive dashboard with sidebar navigation
- **Project Management**: Create, edit, delete projects and assign members
- **Task Management**: Kanban board with drag & drop functionality
- **Authentication & Roles**: JWT authentication with role-based access (Admin, Manager, Employee)
- **Real-Time Updates**: Live task and project updates via WebSockets
- **Notifications**: In-app notifications for assignments and deadlines
- **Responsive Design**: Works on desktop and mobile devices

## Tech Stack

### Frontend
- React 18 with Vite
- Tailwind CSS for styling
- React Router for navigation
- React Beautiful DnD for drag & drop
- React Query for state management
- WebSocket client for real-time updates

### Backend
- FastAPI for REST API
- SQLite database with SQLAlchemy ORM
- JWT authentication
- WebSocket support for real-time features
- Role-based access control

## Project Structure

```
taskflow/
├── frontend/          # React frontend application
│   ├── src/
│   ├── public/
│   └── package.json
├── backend/           # FastAPI backend application
│   ├── app/
│   ├── requirements.txt
│   └── main.py
└── README.md
```

## Getting Started

### Prerequisites
- Node.js 18+ and npm
- Python 3.8+
- Git

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

### Backend Setup
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

## API Endpoints

- **Authentication**: `/auth/login`, `/auth/signup`, `/auth/me`
- **Users**: `/users/` (CRUD operations)
- **Projects**: `/projects/` (CRUD operations)
- **Tasks**: `/tasks/` (CRUD operations)
- **WebSocket**: `/ws` (real-time updates)

## Development

1. Start the backend server first
2. Start the frontend development server
3. Open http://localhost:5173 in your browser

## License

MIT License