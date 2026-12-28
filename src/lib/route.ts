import "server-only";
import { AppError } from "./ai";
import { getUser } from "./auth";

/** Runs a route for a signed-in person or guest, and turns failures into messages worth reading. */
export async function forUser(run: (user: NonNullable<Awaited<ReturnType<typeof getUser>>>) => Promise<Response>) {
  try {
    const user = await getUser();
    if (!user) throw new AppError("Your session has ended. Sign in again.", 401);
    return await run(user);
  } catch (error) {
    if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
  }
}
