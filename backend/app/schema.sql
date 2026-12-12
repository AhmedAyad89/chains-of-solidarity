CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    occurred_start TEXT NOT NULL,
    occurred_end TEXT,
    country_code TEXT NOT NULL,
    country_name TEXT NOT NULL,
    region TEXT,
    locality TEXT NOT NULL,
    latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    trust_rating TEXT NOT NULL CHECK (
        trust_rating IN ('verified', 'corroborated', 'reported', 'disputed')
    ),
    trust_rationale TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (occurred_end IS NULL OR occurred_end >= occurred_start)
);

CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_categories (
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    category_id TEXT NOT NULL REFERENCES categories(id),
    PRIMARY KEY (event_id, category_id)
);

CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY,
    publisher TEXT NOT NULL,
    title TEXT NOT NULL,
    url TEXT UNIQUE,
    publication_date TEXT,
    source_type TEXT NOT NULL CHECK (
        source_type IN (
            'local_report',
            'local_news',
            'international_court',
            'un_body',
            'human_rights_org',
            'journalism',
            'primary_document',
            'other'
        )
    ),
    section TEXT
);

CREATE TABLE IF NOT EXISTS event_sources (
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES sources(id),
    stance TEXT NOT NULL CHECK (stance IN ('supports', 'disputes')),
    PRIMARY KEY (event_id, source_id)
);

CREATE TABLE IF NOT EXISTS corrections (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_published_dates
    ON events(status, occurred_start DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_country ON events(country_code);
CREATE INDEX IF NOT EXISTS idx_event_categories_category
    ON event_categories(category_id, event_id);
CREATE INDEX IF NOT EXISTS idx_event_sources_source
    ON event_sources(source_id, event_id);
CREATE INDEX IF NOT EXISTS idx_corrections_event
    ON corrections(event_id, created_at);

INSERT INTO categories (id, label) VALUES
    ('land_confiscation', 'Land confiscation'),
    ('settler_state_violence', 'Settler/state violence'),
    ('demolitions', 'Demolitions'),
    ('forced_displacement', 'Forced displacement'),
    ('tourism_normalization', 'Tourism/normalization on occupied land'),
    ('corporate_institutional_complicity', 'Corporate/institutional complicity')
ON CONFLICT(id) DO NOTHING;
