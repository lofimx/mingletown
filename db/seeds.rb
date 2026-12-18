# Creates each world's own space and maps if they don't exist; never overwrites
# edits. Deploys run this on every boot (bin/rails mingletown:seed, from bin/docker-entrypoint).
World.seed_all
