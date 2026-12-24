import { NextResponse, type NextRequest } from "next/server";

// O servidor assina com as carteiras de teste: só atende a própria máquina
// (bloqueia também DNS rebinding).
export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (host !== "localhost" && host !== "127.0.0.1") return new NextResponse("Somente local.", { status: 403 });
  return NextResponse.next();
}
