import { NextRequest, NextResponse } from "next/server";
import { Coordinator } from "@/lib/coordinator";
import { ChatMessage } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const { request: userRequest, stream } = await request.json();

    if (!userRequest || typeof userRequest !== "string") {
      return NextResponse.json(
        { error: "Invalid request. Please provide a request string." },
        { status: 400 }
      );
    }

    const coordinator = new Coordinator();

    // If streaming is requested, use Server-Sent Events
    if (stream) {
      const encoder = new TextEncoder();

      const customReadable = new ReadableStream({
        async start(controller) {
          try {
            // Stream chat messages as they arrive
            const result = await coordinator.orchestrateWorkflow(
              userRequest,
              (message: ChatMessage) => {
                const data = JSON.stringify({ type: "message", data: message });
                controller.enqueue(encoder.encode(`data: ${data}\n\n`));
              }
            );

            // Send the final DAG
            const dagData = JSON.stringify({ type: "dag", data: result.dag });
            controller.enqueue(encoder.encode(`data: ${dagData}\n\n`));

            // Send completion event
            const doneData = JSON.stringify({ type: "done" });
            controller.enqueue(encoder.encode(`data: ${doneData}\n\n`));

            controller.close();
          } catch (error) {
            const errorData = JSON.stringify({
              type: "error",
              data: error instanceof Error ? error.message : "Failed to process workflow"
            });
            controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
            controller.close();
          }
        },
      });

      return new NextResponse(customReadable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
        },
      });
    }

    // Non-streaming (original behavior)
    const result = await coordinator.orchestrateWorkflow(userRequest);

    return NextResponse.json({
      success: true,
      chatHistory: result.chatHistory,
      dag: result.dag,
    });
  } catch (error) {
    console.error("Error processing workflow:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to process workflow",
        details: error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}
