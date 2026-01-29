# Demo
https://github.com/user-attachments/assets/d4c2304a-95a2-41f7-92d5-74e946be6bcf


# Video Management System

A full-stack video management platform with multi-tenant architecture, AI-powered content moderation, and secure video streaming capabilities.

## Features

### Multi-Tenant Architecture
- **Tenant Management**: Create and manage multiple isolated tenant environments
- **User Management**: Admin dashboard for creating tenant-specific users
- **Auto-Generated Credentials**: Secure password generation and email delivery for new users
- **Role-Based Access Control**: Separate admin and user dashboards with appropriate permissions

### AI-Powered Content Moderation
- **Sightengine API Integration**: Automated video safety analysis
- **Frame-by-Frame Analysis**: Comprehensive content scanning across video frames
- **Safety Scoring**: Real-time safety scores (0-100%) for uploaded videos
- **Status Indicators**: Clear visual feedback on video safety status (Safe/Flagged)

### Video Management
- **Secure Upload**: Multi-tenant video upload with automatic content moderation
- **Video Streaming**: Built-in video playback capabilities
- **Metadata Tracking**: Upload timestamps, analysis results, and frame counts
- **User Dashboard**: Personalized video library for each tenant user

### Authentication & Security
- **Tenant-Based Login**: Secure authentication with tenant name, email, and password
- **Credential Management**: Automated credential generation and distribution
- **Session Management**: Secure user sessions with proper authorization

## Tech Stack

### Backend
- **Node.js**: Server-side runtime
- **Express.js**: Web application framework
- **MongoDB**: NoSQL database for multi-tenant data storage
- **Nodemon**: Development server with hot reload

### Frontend
- **EJS**: Templating engine for server-side rendering
- **Responsive Design**: Clean, modern UI with mobile support

### Third-Party Services
- **Sightengine API**: AI-powered content moderation service
- **Email Service**: Nodemailer

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or Atlas)
- Sightengine API credentials

### Installation

1. Clone the repository
```bash
git clone <repository-url>
cd <repository>
```

2. Install dependencies
```bash
npm install
```

3. Configure environment variables
Create a `.env` file with the following:
```env
EMAIL_USER=<email-service-config> example@gmail.com
EMAIL_APP_PASSWORD=<email-service-config> appPasswords in Google
SIGHTENGINE_API_USER=<your-api-user>
SIGHTENGINE_API_SECRET=<your-api-secret>
JWT_SECRET=<your-Jwt-secret-string>
```

4. Start the development server
```bash
npx nodemon
```

5. Access the application
```
http://localhost:3000
```

## Security Features

- Password hashing and encryption
- Tenant-based data isolation
- Secure session management
- API key protection for third-party services
- Input validation and sanitization
