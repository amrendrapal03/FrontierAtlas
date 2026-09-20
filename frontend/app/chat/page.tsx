import { Suspense } from "react";
import ChatPageContent from "./ChatPageContent";
export default function ChatPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F7F2] text-[#111111]">Loading chat...</div>}>
      <ChatPageContent />
    </Suspense>
  );
}