CREATE TABLE meta (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    usuario_id BIGINT NOT NULL,
    pedido CHAR(36) NOT NULL,
    UNIQUE (usuario_id, pedido),
    nome VARCHAR(100) NOT NULL,
    inicio DATE NOT NULL,
    prazo DATE NOT NULL,
    alvo DECIMAL(15,2) NOT NULL,
    inicial DECIMAL(15,2) NOT NULL,
    aporte DECIMAL(15,2) NOT NULL,
    taxa DECIMAL(18,8) NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuario(id)
);

CREATE TABLE registro_meta (
    meta_id BIGINT NOT NULL,
    mes DATE NOT NULL,
    aporte DECIMAL(15,2) NOT NULL,
    saldo DECIMAL(15,2) NOT NULL,
    PRIMARY KEY (meta_id, mes),
    FOREIGN KEY (meta_id) REFERENCES meta(id) ON DELETE CASCADE
);
