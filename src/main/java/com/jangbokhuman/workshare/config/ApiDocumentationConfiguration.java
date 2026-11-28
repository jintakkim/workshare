package com.jangbokhuman.workshare.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.servers.Server;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.customizers.PropertyCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.lang.Nullable;

import java.lang.annotation.Annotation;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// The React app's API types are generated from this description. Response fields are always present, so every
// property is required and only fields marked @Nullable may hold null; the server is relative to stay the same on every machine.
@Configuration
public class ApiDocumentationConfiguration {
    private static final String NULL_TYPE = "null";

    @Bean
    OpenAPI createOpenApi() {
        return new OpenAPI()
                .info(new Info().title("workshare API").version("1"))
                .servers(List.of(new Server().url("/")));
    }

    @Bean
    PropertyCustomizer createNullablePropertyCustomizer() {
        return (property, type) -> {
            Annotation[] annotations = type.getCtxAnnotations();
            if (annotations == null || Arrays.stream(annotations).noneMatch(Nullable.class::isInstance)) {
                return property;
            }
            if (property.get$ref() != null) {
                return new Schema<>().anyOf(List.of(new Schema<>().$ref(property.get$ref()), new Schema<>().type(NULL_TYPE)));
            }
            property.addType(NULL_TYPE);
            return property;
        };
    }

    @Bean
    OpenApiCustomizer createRequiredPropertyCustomizer() {
        return openApi -> openApi.getComponents().getSchemas().values().forEach(schema -> {
            if (schema.getProperties() != null) {
                schema.setRequired(new ArrayList<>(schema.getProperties().keySet()));
            }
        });
    }
}
