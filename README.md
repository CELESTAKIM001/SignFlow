# Signature Collector

A modern web application that collects digital signatures with a beautiful UI, preview modal, and SQLite storage.

## Features

- ✍️ **Canvas Drawing**: Draw signatures directly on a canvas
- 👁️ **Preview Modal**: Review name, email, and signature before submitting
- 📧 **Email Collection**: Captures signer's name and email
- 💾 **SQLite Storage**: Signatures are securely stored in a local database
- 📱 **Responsive Design**: Works on desktop and mobile devices
- ✨ **Modern UI**: Clean, professional interface with smooth animations

## Prerequisites

- Node.js 14+ and npm installed

## Installation

1. Navigate to the project directory:
```bash
cd c:\Users\Kimathi\Documents\sign
```

2. Install dependencies:
```bash
npm install
```

## Running the Server

Start the server:
```bash
npm start
```

The application will be available at **http://localhost:3000**

## How to Use

1. Enter your full name
2. Enter your email address
3. Draw your signature on the canvas
4. Click **Preview & Confirm** to review your signature
5. Click **Submit** to save (or **Cancel** to go back)
6. Success message appears after saving

## API Endpoints

### POST /api/save-signature
Saves a signature to the database.

**Request:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "signatureData": "data:image/png;base64,..."
}
```

**Response:**
```json
{
  "success": true,
  "id": 1
}
```

### GET /api/signatures
Retrieves all saved signatures (metadata only).

**Response:**
```json
[
  {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "created_at": "2026-02-25 10:30:00"
  }
]
```

## Database

Signatures are stored in `signatures.db` (SQLite) with the following schema:

```sql
CREATE TABLE signatures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  signature_data TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
```

## File Structure

```
sign/
├── server.js           # Express server & API routes
├── package.json        # Dependencies
├── signatures.db       # SQLite database (created on first run)
├── public/
│   ├── index.html      # Main HTML page
│   └── app.js          # Frontend JavaScript
└── README.md           # This file
```

## Development

To modify the application:

- Edit `public/index.html` for the UI layout
- Edit `public/app.js` for client-side logic
- Edit `server.js` for backend API routes

After making changes, restart the server with `npm start`.

## Notes

- Signatures are stored as base64-encoded PNG images in SQLite
- The canvas supports both mouse and touch input
- Maximum request size is limited to 50MB for signatures
- Clear button allows users to redraw if needed

Enjoy collecting signatures! 🎉
