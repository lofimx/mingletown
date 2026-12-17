-- Run once by the Postgres accessory when its data volume is first created
-- (docker-entrypoint-initdb.d): the app's database, plus one each for Solid
-- Cache, Queue and Cable. db:prepare then loads their schemas and seeds.
CREATE DATABASE mingletown_production;
CREATE DATABASE mingletown_production_cache;
CREATE DATABASE mingletown_production_queue;
CREATE DATABASE mingletown_production_cable;
