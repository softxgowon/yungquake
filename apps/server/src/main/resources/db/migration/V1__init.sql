CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE users (
  id bigserial PRIMARY KEY,
  location geography(Point, 4326) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX users_location_idx ON users USING gist (location);

CREATE TABLE seismic_events (
  id bigserial PRIMARY KEY,
  magnitude numeric(3, 1) NOT NULL CHECK (magnitude BETWEEN 0 AND 10),
  epicenter geography(Point, 4326) NOT NULL,
  occurred_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seismic_events_epicenter_idx ON seismic_events USING gist (epicenter);

CREATE TABLE felt_reports (
  id bigserial PRIMARY KEY,
  seismic_event_id bigint NOT NULL REFERENCES seismic_events (id) ON DELETE CASCADE,
  intensity int NOT NULL CHECK (intensity BETWEEN 1 AND 5),
  building_type text CHECK (building_type IN ('apartment_complex', 'stalin', 'private_house')),
  location geography(Point, 4326) NOT NULL,
  felt_at timestamptz NOT NULL,
  media_file text,
  media_type text
);
CREATE INDEX felt_reports_location_idx ON felt_reports USING gist (location);
CREATE INDEX felt_reports_event_idx ON felt_reports (seismic_event_id);

CREATE TABLE pet_reports (
  id bigserial PRIMARY KEY,
  animal text NOT NULL CHECK (animal IN ('dog', 'cat', 'bird', 'horse', 'rodent', 'fish')),
  location geography(Point, 4326) NOT NULL,
  observed_at timestamptz NOT NULL
);
CREATE INDEX pet_reports_location_idx ON pet_reports USING gist (location);
CREATE INDEX pet_reports_observed_idx ON pet_reports (observed_at);

CREATE TABLE shadow_signals (
  id bigserial PRIMARY KEY,
  level double precision NOT NULL CHECK (level BETWEEN 0 AND 100),
  location geography(Point, 4326) NOT NULL,
  recorded_at timestamptz NOT NULL
);
CREATE INDEX shadow_signals_location_idx ON shadow_signals USING gist (location);
CREATE INDEX shadow_signals_recorded_idx ON shadow_signals (recorded_at);
