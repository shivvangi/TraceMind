import "@testing-library/jest-dom";
import React from "react";

// Mock ResizeObserver for Recharts in jsdom
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverMock;

class WebSocketMock {
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  close() {}
}
globalThis.WebSocket = WebSocketMock as unknown as typeof WebSocket;
