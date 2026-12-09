package com.ooad.charity;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("h2")
class CharityApplicationTests {

    @Test
    void contextLoadsAndSchemaValidates() {
        // Xác minh Flyway V1+V2 (16 bảng) khớp 100% với 14 JPA Entities (ddl-auto=validate)
    }
}
