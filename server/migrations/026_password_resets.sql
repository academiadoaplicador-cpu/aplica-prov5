-- Recuperação de senha por e-mail. Guarda só o hash do token (o token em si
-- existe apenas no link enviado), com validade curta e uso único.
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  -- Um pedido ativo por conta: um novo pedido substitui o anterior.
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  -- E-mail para onde o link foi enviado: se a conta trocar de e-mail, o link deixa de valer.
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Sessões emitidas antes desta data deixam de valer (preenchido na redefinição).
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;
