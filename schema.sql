-- PostgreSQL database setup for Tickitty by JBIT (Multi-User architecture)

-- Clean up existing tables if they exist
DROP TABLE IF EXISTS public.tickets CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

-- Create users table
CREATE TABLE public.users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create tickets table
CREATE TABLE public.tickets (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES public.users(id) ON DELETE CASCADE,
    ticket_name VARCHAR(255) NOT NULL,
    ticket_pipeline VARCHAR(100),
    ticket_description TEXT,
    ticket_category VARCHAR(100),
    dso_practice_ticket BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial whitelisted users
INSERT INTO public.users (email, is_active) VALUES
('user@email.com', TRUE);

-- Seed initial ticket templates linked to users
-- User ID 1: user@email.com
INSERT INTO public.tickets (user_id, ticket_name, ticket_pipeline, ticket_description, ticket_category, dso_practice_ticket) VALUES
(1, 'Unlock Doc', 'Cloud Support Tier 1', 'Description / Instruction', 'Unlock Document', FALSE);                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             
