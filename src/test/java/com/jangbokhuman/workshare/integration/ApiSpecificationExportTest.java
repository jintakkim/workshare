package com.jangbokhuman.workshare.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.lang.reflect.ParameterizedType;
import java.lang.reflect.RecordComponent;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

// Writes the API description the React app generates its types from. CI fails when the committed copy is stale.
@DisplayName("프론트 API 명세 내보내기")
class ApiSpecificationExportTest extends BusinessFeatureTestSupport {
    private static final Path SPECIFICATION = Path.of("frontend", "openapi.json");

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping requestMappingHandlerMapping;

    // springdoc names schemas by simple class name, so two records called Day would silently merge into one.
    @Test
    @DisplayName("API가 주고받는 타입은 서로 다른 이름을 쓴다")
    void apiTypesHaveUniqueNames() {
        Map<String, Set<Class<?>>> typesByName = new HashMap<>();
        requestMappingHandlerMapping.getHandlerMethods().values().stream()
                .filter(method -> method.getBeanType().isAnnotationPresent(RestController.class))
                .forEach(method -> {
                    collectTypes(method.getMethod().getGenericReturnType(), typesByName);
                    for (java.lang.reflect.Type parameter : method.getMethod().getGenericParameterTypes()) {
                        collectTypes(parameter, typesByName);
                    }
                });
        assertThat(typesByName).allSatisfy((name, types) -> assertThat(types).as(name).hasSize(1));
    }

    private void collectTypes(java.lang.reflect.Type type, Map<String, Set<Class<?>>> typesByName) {
        if (type instanceof ParameterizedType parameterized) {
            for (java.lang.reflect.Type argument : parameterized.getActualTypeArguments()) {
                collectTypes(argument, typesByName);
            }
            return;
        }
        if (!(type instanceof Class<?> type1) || !type1.getPackageName().startsWith("com.jangbokhuman")) {
            return;
        }
        if (!typesByName.computeIfAbsent(type1.getSimpleName(), name -> new HashSet<>()).add(type1)) {
            return;
        }
        if (type1.isRecord()) {
            for (RecordComponent component : type1.getRecordComponents()) {
                collectTypes(component.getGenericType(), typesByName);
            }
        }
    }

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
