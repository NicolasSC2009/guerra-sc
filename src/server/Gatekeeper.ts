// GUERRA SC: o OpenFront carregava aqui um modulo privado (anti-bot,
// impressao digital etc.). Este projeto usa so a versao que repassa as
// chamadas; o limite de requisicoes fica no express-rate-limit (Server.ts).
import { Request, Response, NextFunction } from "express";
import http from "http";

export enum LimiterType {
  Get = "get",
  Post = "post",
  Put = "put",
  WebSocket = "websocket",
}

export interface Gatekeeper {
  httpHandler: (
    limiterType: LimiterType,
    fn: (req: Request, res: Response, next: NextFunction) => Promise<any>,
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;

  wsHandler: (
    req: http.IncomingMessage | string,
    fn: (message: string) => Promise<void>,
  ) => (message: string) => Promise<void>;
}

export class NoOpGatekeeper implements Gatekeeper {
  httpHandler(
    limiterType: LimiterType,
    fn: (req: Request, res: Response, next: NextFunction) => Promise<any>,
  ) {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        await fn(req, res, next);
      } catch (error) {
        next(error);
      }
    };
  }

  wsHandler(
    req: http.IncomingMessage | string,
    fn: (message: string) => Promise<void>,
  ) {
    return async (message: string) => {
      try {
        await fn(message);
      } catch (error) {
        console.error("WebSocket handler error:", error);
      }
    };
  }
}

export const gatekeeper: Gatekeeper = new NoOpGatekeeper();
