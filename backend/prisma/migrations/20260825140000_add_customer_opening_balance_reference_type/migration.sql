-- Safe, non-destructive migration to add OPENING_BALANCE enum value to CustomerReferenceType.
-- This does not touch, modify, or drop any existing tables or rows.
ALTER TYPE "CustomerReferenceType" ADD VALUE IF NOT EXISTS 'OPENING_BALANCE';
