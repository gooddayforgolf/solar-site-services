# Solar Site Services — Document Handover Portal

A secure document handover portal with QR code generation. Upload documents, generate QR codes, and let field installers scan to view or download files on their phones.

## Features

- **Drag & drop upload** — PDF, Word, Excel, images
- **QR code generation** — auto-generated for each uploaded document
- **Secure viewer** — documents accessible only via unique UUID tokens
- **Mobile friendly** — designed for field workers scanning on phones
- **Admin PIN protection** — simple environment variable PIN for admin access
- **Rate limiting** — prevents abuse on public viewer routes
- **Security headers** — Helmet.js for hardened HTTP headers

## Quick Start (Local)

```bash
# Install dependencies
npm install

# Start the server
npm start

# Or with hot-reload for development
npm run dev
```

The app runs at `http://localhost:3000` with default PIN `changeme123`.

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Server port |
| `ADMIN_PIN` | `changeme123` | PIN to access the admin upload page |
| `BASE_URL` | `http://localhost:3000` | Public URL used in QR codes |
| `MAX_FILE_SIZE_MB` | `50` | Maximum upload file size in MB |

## Docker

```bash
# Build and run
docker compose up -d

# With custom environment
ADMIN_PIN=mysecretpin BASE_URL=https://docs.example.com docker compose up -d
```

## Deploy to Railway

1. Push this repo to GitHub
2. Create a new project on [Railway](https://railway.app)
3. Connect your GitHub repo
4. Add environment variables: `ADMIN_PIN`, `BASE_URL`
5. Railway auto-detects the Dockerfile and deploys

## Deploy to Render

1. Push this repo to GitHub
2. Create a new **Web Service** on [Render](https://render.com)
3. Connect your GitHub repo
4. Set build command: `npm install`
5. Set start command: `npm start`
6. Add environment variables under **Environment**

## Deploy to a VPS

```bash
# Clone and install
git clone <your-repo-url> /opt/solar-site-services
cd /opt/solar-site-services
npm ci --omit=dev

# Create .env file
cp .env.example .env
# Edit .env with your values

# Run with a process manager
npm install -g pm2
pm2 start server.js --name solar-site-services
pm2 save
pm2 startup

# Set up reverse proxy with nginx/caddy for HTTPS
```

## Project Structure

```
solar-site-services/
├── server.js            # Express app + API routes
├── package.json
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── data/
│   └── db.json          # JSON database (auto-created)
├── uploads/             # Uploaded files (UUID subdirectories)
└── public/
    ├── index.html       # Admin page
    ├── viewer.html      # Public viewer page
    ├── 404.html         # Not found page
    ├── css/style.css    # All styles
    └── js/
        ├── admin.js     # Admin panel logic
        └── viewer.js    # Viewer page logic
```

## Security

- Files are stored in UUID-named directories, never accessible by filename
- All file access goes through token lookup — no directory listing
- Path traversal protection on file serving
- Rate limiting on all public routes
- Helmet.js security headers
- Admin routes require PIN authentication
