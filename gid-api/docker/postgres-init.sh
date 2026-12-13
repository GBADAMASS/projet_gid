#!/bin/sh
# Crée la base centrale et une base par pays (exécuté une seule fois, au premier démarrage du volume).
# Les bases de test (préfixe gidtest) sont créées par les tests eux-mêmes.
set -e
for db in gid_central gid_togo gid_niger gid_mali; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres -c "CREATE DATABASE $db"
done
