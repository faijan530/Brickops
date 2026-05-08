import jwt from "jsonwebtoken";
import { config } from "../../../core/config";
import { JwtAccessPayload, JwtRefreshPayload } from "../types/auth.types";
import type { SignOptions } from "jsonwebtoken";

const accessExpiresIn = config.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"];
const refreshExpiresIn = config.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"];

export const signAccessToken = (payload: JwtAccessPayload): string =>
  jwt.sign(payload, config.JWT_ACCESS_SECRET, { expiresIn: accessExpiresIn });

export const signRefreshToken = (payload: JwtRefreshPayload): string =>
  jwt.sign(payload, config.JWT_REFRESH_SECRET, { expiresIn: refreshExpiresIn });

export const verifyAccessToken = (token: string): JwtAccessPayload =>
  jwt.verify(token, config.JWT_ACCESS_SECRET) as JwtAccessPayload;

export const verifyRefreshToken = (token: string): JwtRefreshPayload =>
  jwt.verify(token, config.JWT_REFRESH_SECRET) as JwtRefreshPayload;
