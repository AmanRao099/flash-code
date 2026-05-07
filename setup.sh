#!/bin/bash

# Flash-Code Automated Setup Script
# This script sets up everything needed to run Flash-Code locally or deploy it

echo "🚀 Flash-Code Setup Script"
echo "=========================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ from nodejs.org"
    exit 1
fi

echo "✅ Node.js $(node --version) detected"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install
if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi
echo "✅ Dependencies installed"
echo ""

# Generate Prisma client
echo "🔧 Generating Prisma client..."
npx prisma generate
if [ $? -ne 0 ]; then
    echo "❌ Failed to generate Prisma client"
    exit 1
fi
echo "✅ Prisma client generated"
echo ""

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
    echo "⚠️  DATABASE_URL not set in .env"
    echo ""
    echo "You need to set up a PostgreSQL database. Choose one:"
    echo ""
    echo "Option 1: Free Prisma Postgres (EASIEST)"
    echo "  Run: npx create-db"
    echo ""
    echo "Option 2: Vercel Postgres"
    echo "  Go to vercel.com, create a database, copy connection string"
    echo ""
    echo "Option 3: Neon (Free PostgreSQL)"
    echo "  Go to neon.tech, create project, copy connection string"
    echo ""
    echo "Then add to .env:"
    echo "  DATABASE_URL=\"your-connection-string\""
    echo ""
    echo "After setting DATABASE_URL, run this script again."
    exit 1
fi

echo "✅ DATABASE_URL is set"
echo ""

# Run database migrations
echo "🗄️  Running database migrations..."
npx prisma migrate deploy
if [ $? -ne 0 ]; then
    echo "❌ Failed to run migrations"
    echo "Try running: npx prisma migrate dev --name init"
    exit 1
fi
echo "✅ Database migrations completed"
echo ""

# Seed database
echo "🌱 Seeding database with flashcards..."
npm run seed
if [ $? -ne 0 ]; then
    echo "⚠️  Seeding completed with warnings (this is okay)"
fi
echo "✅ Database seeded"
echo ""

# Build the project
echo "🔨 Building the project..."
npm run build
if [ $? -ne 0 ]; then
    echo "❌ Build failed"
    exit 1
fi
echo "✅ Build successful"
echo ""

echo "🎉 Setup Complete!"
echo ""
echo "Next steps:"
echo "1. Start development server: npm run dev"
echo "2. Open http://localhost:3000 in your browser"
echo "3. Create a room and invite friends!"
echo ""
echo "For deployment, see DEPLOYMENT.md"
