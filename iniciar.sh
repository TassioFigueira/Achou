#!/bin/sh
cd "$(dirname "$0")" || exit 1
exec node --no-warnings src/servidor.js
