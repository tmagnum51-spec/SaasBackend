import { Response, NextFunction } from "express";
import { AuthRequest } from "../types";
import { verifyToken, extractTokenFromHeader } from "../utils/jwt";
import { sendAuthError } from "../utils/response";
import prisma from "../lib/prisma";

/**
 * Middleware d'authentification pour vérifier les tokens JWT
 * Vérifie d'abord les cookies HttpOnly, puis le header Authorization par sécurité
 */
export const authenticateToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // 1. On cherche d'abord dans le cookie HttpOnly (req.cookies.token)
    // 2. Si absent, on cherche dans le header Authorization par sécurité
    let token = req.cookies?.token;

    if (!token && req.headers.authorization) {
      token = extractTokenFromHeader(req.headers.authorization);
    }

    if (!token) {
      sendAuthError(res, "Token d'authentification manquant");
      return;
    }

    // Vérifier et décoder le token
    const decoded = verifyToken(token);

    // Récupérer l'utilisateur depuis la base de données
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    if (!user) {
      sendAuthError(res, "Utilisateur non trouvé");
      return;
    }

    // Ajouter les informations de l'utilisateur à la requête
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name || undefined,
    };
    next();
  } catch (error) {
    console.error("Erreur d'authentification:", error);

    if (error instanceof Error) {
      sendAuthError(res, error.message);
    } else {
      sendAuthError(res, "Erreur d'authentification");
    }
  }
};

/**
 * Middleware optionnel d'authentification
 */
export const optionalAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let token = req.cookies?.token;
    if (!token && req.headers.authorization) {
      token = extractTokenFromHeader(req.headers.authorization);
    }

    if (!token) {
      next();
      return;
    }

    const decoded = verifyToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    if (user) {
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name || undefined,
      };
    }

    next();
  } catch (error) {
    console.warn("Erreur d'authentification optionnelle:", error);
    next();
  }
};