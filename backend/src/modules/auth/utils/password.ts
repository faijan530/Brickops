import bcrypt from "bcryptjs";
import { config } from "../../../core/config";

export const hashPassword = async (plainTextPassword: string): Promise<string> =>
  bcrypt.hash(plainTextPassword, config.BCRYPT_SALT_ROUNDS);

export const comparePassword = async (plainTextPassword: string, hashedPassword: string): Promise<boolean> =>
  bcrypt.compare(plainTextPassword, hashedPassword);