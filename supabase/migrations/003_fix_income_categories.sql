-- Migration: Fix income category and add Salary category
-- Run this in Supabase SQL Editor

-- Update the Income category to mark it as income
UPDATE categories SET is_income = true WHERE name = 'Income';

-- Add Salary as a separate income category  
INSERT INTO categories (name, is_income) VALUES ('Salary', true)
ON CONFLICT (name) DO UPDATE SET is_income = true;

-- Add Freelance/Side Income category
INSERT INTO categories (name, is_income) VALUES ('Freelance', true)
ON CONFLICT (name) DO UPDATE SET is_income = true;

-- Add Investments category (can be both income and expense)
INSERT INTO categories (name, is_income) VALUES ('Investment', false)
ON CONFLICT (name) DO NOTHING;

-- Add Refund category as income
INSERT INTO categories (name, is_income) VALUES ('Refund', true)
ON CONFLICT (name) DO UPDATE SET is_income = true;
