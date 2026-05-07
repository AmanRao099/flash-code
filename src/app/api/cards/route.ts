import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export interface FlashCard {
  id: number;
  question: string;
  answer: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get("category");

    let cards;

    if (category && category !== "All") {
      // Filter by specific category
      cards = await prisma.flashCard.findMany({
        where: {
          category: {
            equals: category,
            mode: "insensitive",
          },
        },
        orderBy: {
          id: "asc",
        },
      });
    } else {
      // Return all cards
      cards = await prisma.flashCard.findMany({
        orderBy: {
          category: "asc",
        },
      });
    }

    return NextResponse.json(cards);
  } catch (error) {
    console.error("Error fetching flashcards:", error);
    return NextResponse.json(
      { error: "Failed to fetch flashcards" },
      { status: 500 }
    );
  }
}
