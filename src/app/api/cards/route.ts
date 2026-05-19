// Cards API. Wire contract unchanged from the Prisma version — the
// response is still an array of FlashCard records with the same field set.
// All persistence concerns are delegated to IFlashCardRepository, so this
// file knows nothing about JSON, indexes, or transactions.

import { NextResponse, NextRequest } from "next/server";
import { getContainer } from "@/lib/storage/container";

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
    const { flashCards } = await getContainer();
    const category = request.nextUrl.searchParams.get("category");

    const cards = category && category !== "All"
      ? await flashCards.listByCategory(category)
      : await flashCards.listAll("category");

    return NextResponse.json(cards);
  } catch (error) {
    console.error("Error fetching flashcards:", error);
    return NextResponse.json(
      { error: "Failed to fetch flashcards" },
      { status: 500 }
    );
  }
}
