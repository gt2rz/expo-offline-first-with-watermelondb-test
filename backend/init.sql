CREATE TABLE IF NOT EXISTS order_statuses (
    id INTEGER PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);

INSERT INTO order_statuses (id, name) VALUES 
(1, 'creada'),
(2, 'en camino'),
(3, 'entregada')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(36) PRIMARY KEY,
    date_delivery TIMESTAMP NOT NULL,
    status_id INTEGER DEFAULT 1 REFERENCES order_statuses(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP
);

-- Trigger to update updated_at automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Seed data with UUIDs (manually generated for this script)
INSERT INTO orders (id, date_delivery, status_id) VALUES 
('550e8400-e29b-41d4-a716-446655440000', '2024-02-20 10:00:00', 1),
('550e8400-e29b-41d4-a716-446655440001', '2024-02-21 14:30:00', 1),
('550e8400-e29b-41d4-a716-446655440002', '2024-02-22 09:15:00', 2),
('550e8400-e29b-41d4-a716-446655440003', '2024-02-23 18:00:00', 1),
('550e8400-e29b-41d4-a716-446655440004', '2024-02-24 12:00:00', 3);
