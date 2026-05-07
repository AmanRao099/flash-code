@echo off

REM Flash-Code Automated Setup Script for Windows
REM This script sets up everything needed to run Flash-Code

echo.
echo 🚀 Flash-Code Setup Script for Windows
echo ======================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed. Please install Node.js 18+ from nodejs.org
    exit /b 1
)

for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
echo ✅ Node.js %NODE_VERSION% detected
echo.

REM Install dependencies
echo 📦 Installing dependencies...
call npm install
if %errorlevel% neq 0 (
    echo ❌ Failed to install dependencies
    exit /b 1
)
echo ✅ Dependencies installed
echo.

REM Generate Prisma client
echo 🔧 Generating Prisma client...
call npx prisma generate
if %errorlevel% neq 0 (
    echo ❌ Failed to generate Prisma client
    exit /b 1
)
echo ✅ Prisma client generated
echo.

REM Check if DATABASE_URL is set
if not defined DATABASE_URL (
    echo ⚠️  DATABASE_URL not set in .env
    echo.
    echo You need to set up a PostgreSQL database. Choose one:
    echo.
    echo Option 1: Free Prisma Postgres ^(EASIEST^)
    echo   Run: npx create-db
    echo.
    echo Option 2: Vercel Postgres
    echo   Go to vercel.com, create a database, copy connection string
    echo.
    echo Option 3: Neon ^(Free PostgreSQL^)
    echo   Go to neon.tech, create project, copy connection string
    echo.
    echo Then add to .env:
    echo   DATABASE_URL="your-connection-string"
    echo.
    echo After setting DATABASE_URL, run this script again.
    exit /b 1
)

echo ✅ DATABASE_URL is set
echo.

REM Run database migrations
echo 🗄️  Running database migrations...
call npx prisma migrate deploy
if %errorlevel% neq 0 (
    echo ❌ Failed to run migrations
    echo Try running: npx prisma migrate dev --name init
    exit /b 1
)
echo ✅ Database migrations completed
echo.

REM Seed database
echo 🌱 Seeding database with flashcards...
call npm run seed
echo ✅ Database seeded
echo.

REM Build the project
echo 🔨 Building the project...
call npm run build
if %errorlevel% neq 0 (
    echo ❌ Build failed
    exit /b 1
)
echo ✅ Build successful
echo.

echo 🎉 Setup Complete!
echo.
echo Next steps:
echo 1. Start development server: npm run dev
echo 2. Open http://localhost:3000 in your browser
echo 3. Create a room and invite friends!
echo.
echo For deployment, see DEPLOYMENT.md
echo.
pause
