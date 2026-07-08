#!/bin/sh
echo "Entrypoint script started..."
# If the vault secret file exists, source it
if [ -f /vault/secrets/config ]; then
  echo "Vault secret file found at /vault/secrets/config. Sourcing it..."
  . /vault/secrets/config
else
  echo "No vault secret file found at /vault/secrets/config"
fi
# Execute the CMD passed to the container
exec "$@"