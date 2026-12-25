CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE IF NOT EXISTS users(
 id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, pwd text NOT NULL,
 role text NOT NULL CHECK(role IN ('student','teacher','staff','admin')), active boolean DEFAULT true NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY, uid int REFERENCES users NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS settings(id int PRIMARY KEY CHECK(id=1), hours int NOT NULL, days int NOT NULL);
INSERT INTO settings VALUES(1,6,7) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS rooms(id serial PRIMARY KEY,name text UNIQUE NOT NULL,capacity int NOT NULL CHECK(capacity>0),active boolean NOT NULL);
CREATE TABLE IF NOT EXISTS teams(id serial PRIMARY KEY,owner int REFERENCES users NOT NULL,name text NOT NULL);
CREATE TABLE IF NOT EXISTS members(team int REFERENCES teams,uid int REFERENCES users,PRIMARY KEY(team,uid));
CREATE TABLE IF NOT EXISTS bookings(
 id serial PRIMARY KEY,uid int REFERENCES users NOT NULL,room int REFERENCES rooms NOT NULL,team int REFERENCES teams,
 purpose text NOT NULL,size int NOT NULL CHECK(size>0),start_at timestamptz NOT NULL,end_at timestamptz NOT NULL,
 status text DEFAULT 'pending' NOT NULL CHECK(status IN ('pending','approved','rejected','cancelled')),
 CHECK(end_at>start_at),
 EXCLUDE USING gist(room WITH =,tstzrange(start_at,end_at,'[)') WITH &&) WHERE(status IN ('pending','approved')));
CREATE TABLE IF NOT EXISTS devices(id serial PRIMARY KEY,code text UNIQUE NOT NULL,name text NOT NULL,room int REFERENCES rooms NOT NULL,active boolean NOT NULL);
CREATE TABLE IF NOT EXISTS loans(
 id serial PRIMARY KEY,uid int REFERENCES users NOT NULL,device int REFERENCES devices NOT NULL,
 due timestamptz NOT NULL, issued timestamptz,returned timestamptz,
 status text DEFAULT 'pending' NOT NULL CHECK(status IN ('pending','approved','issued','returned','cancelled','rejected','lost')));
CREATE UNIQUE INDEX IF NOT EXISTS reserved ON loans(device) WHERE status IN ('pending','approved','issued');
CREATE TABLE IF NOT EXISTS incidents(id serial PRIMARY KEY,uid int REFERENCES users NOT NULL, device int REFERENCES devices NOT NULL,
 kind text NOT NULL,details text NOT NULL,created timestamptz DEFAULT now(),status text DEFAULT 'open' NOT NULL,note text DEFAULT '');
CREATE UNIQUE INDEX IF NOT EXISTS ongoing ON incidents(device) WHERE status!='resolved';
CREATE TABLE IF NOT EXISTS notices(id serial PRIMARY KEY,uid int REFERENCES users NOT NULL,body text NOT NULL,created timestamptz DEFAULT now(),seen boolean DEFAULT false);
