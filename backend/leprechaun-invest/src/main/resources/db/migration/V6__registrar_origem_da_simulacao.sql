ALTER TABLE simulacao
    ADD COLUMN origem_taxa VARCHAR(255),
    ADD COLUMN data_referencia_taxa VARCHAR(32),
    ADD COLUMN motivo_recomendacao VARCHAR(1000);
