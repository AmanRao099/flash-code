const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const flashcards = [
  {
    question: "What is JSX?",
    answer:
      "JSX is a syntax extension for JavaScript that allows you to describe what your UI should look like using an XML-like syntax.",
    category: "React",
    difficulty: "easy",
  },
  {
    question: "Explain the concept of hooks in React.",
    answer:
      "Hooks are functions that allow you to use state and other React features in functional components. Common hooks include useState, useEffect, and useContext.",
    category: "React",
    difficulty: "medium",
  },
  {
    question: "What is the Virtual DOM?",
    answer:
      "The Virtual DOM is an in-memory representation of the real DOM. React uses it to efficiently update the actual DOM by comparing changes.",
    category: "React",
    difficulty: "medium",
  },
  {
    question: "What is the App Router in Next.js?",
    answer:
      "The App Router is a new routing system in Next.js 13+ that uses the file-system for defining routes, with support for layouts and dynamic routing.",
    category: "Next.js",
    difficulty: "easy",
  },
  {
    question: "What are API Routes?",
    answer:
      "API Routes allow you to create backend endpoints within your Next.js application. They are defined in the api directory and can handle HTTP requests.",
    category: "Next.js",
    difficulty: "easy",
  },
  {
    question: "Explain Server Components vs Client Components.",
    answer:
      "Server Components run on the server and send rendered HTML to the browser, while Client Components run in the browser. Use 'use client' directive for client components.",
    category: "Next.js",
    difficulty: "hard",
  },
  {
    question: "What is TypeScript?",
    answer:
      "TypeScript is a superset of JavaScript that adds static type checking, allowing you to catch errors during development before runtime.",
    category: "TypeScript",
    difficulty: "easy",
  },
  {
    question: "What are interfaces in TypeScript?",
    answer:
      "Interfaces define the structure of objects. They specify what properties and methods an object should have, enabling type checking.",
    category: "TypeScript",
    difficulty: "medium",
  },
  {
    question: "What is normalization in databases?",
    answer:
      "Normalization is the process of organizing data to reduce redundancy and improve data integrity by dividing tables into smaller, related tables.",
    category: "Database",
    difficulty: "hard",
  },
  {
    question: "What is a primary key?",
    answer:
      "A primary key is a column or set of columns that uniquely identifies each record in a table. It ensures data integrity and enables relationships between tables.",
    category: "Database",
    difficulty: "easy",
  },
];

async function main() {
  // Clear existing flashcards
  await prisma.flashCard.deleteMany({});

  console.log("Seeding flashcards...");

  // Create flashcards
  for (const flashcard of flashcards) {
    const created = await prisma.flashCard.create({
      data: flashcard,
    });
    console.log(`Created flashcard: ${created.id} - ${created.question}`);
  }

  console.log("✅ Seeding completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
