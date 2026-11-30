#!/bin/sh
cd "$(dirname "$0")" || exit 1
node --no-warnings src/seed.js && exec node --no-warnings src/servidor.js
