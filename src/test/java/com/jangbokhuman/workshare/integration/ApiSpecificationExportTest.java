package com.jangbokhuman.workshare.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;

import org.junit.jupiter.api.*;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

// Writes the API description the React app generates its types from. CI fails when the committed copy is stale.
@DisplayName("프론트 API 명세 내보내기")
class ApiSpecificationExportTest extends BusinessFeatureTestSupport {
    private static final Path SPECIFICATION = Path.of("frontend", "openapi.json");

    @Test
    @DisplayName("API 명세를 frontend/openapi.json으로 내보낸다")
    void exportApiSpecification() throws Exception {
        String body = mockMvc.perform(get("/v3/api-docs").with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        ObjectMapper objectMapper = new ObjectMapper().enable(SerializationFeature.INDENT_OUTPUT);
        Files.createDirectories(SPECIFICATION.getParent());
        Files.writeString(SPECIFICATION, objectMapper.writeValueAsString(objectMapper.readTree(body)) + "\n");
    }
}
