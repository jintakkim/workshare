package com.jangbokhuman.workshare.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jangbokhuman.workshare.employee.ProfileMessage;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.time.LocalDateTime;

@DisplayName("프로필 한마디")
class ProfileMessageFeatureTest extends BusinessFeatureTestSupport {
    private static final String MESSAGES = "/api/employees/{id}/messages";
    private static final String MESSAGE = "/api/employees/{id}/messages/{messageId}";

    @Test
    @DisplayName("직원은 동료 프로필에 이름이나 익명으로 한마디를 남기고, 익명이어도 작성자는 저장한다")
    void staffLeaveNamedOrAnonymousMessagesAndTheAuthorIsAlwaysStored() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        Long recipient = employeeId("홍길동");

        write(recipient, "김민수", "어제 대신 가 줘서 고마워요", false)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$[0].authorName").value("김민수"));
        testClock.set(TODAY.atTime(9, 0));
        write(recipient, "이서연", "늘 응원해요\r\n화이팅", true);

        mockMvc.perform(get(MESSAGES, recipient).with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$[0].content").value("늘 응원해요\n화이팅"))
                .andExpect(jsonPath("$[0].anonymous").value(true))
                .andExpect(jsonPath("$[0].authorName").doesNotExist())
                .andExpect(jsonPath("$[0].authorId").doesNotExist())
                .andExpect(jsonPath("$[1].authorName").value("김민수"));
        mockMvc.perform(get("/api/employees/{id}", recipient).with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$.canWriteMessage").value(false));
        assertThat(profileMessageRepository.findAll())
                .extracting(ProfileMessage::getAuthorId)
                .containsExactlyInAnyOrder(employeeId("김민수"), employeeId("이서연"));

        mockMvc.perform(get(MESSAGES, recipient).with(testUser("admin", "ADMIN")))
                .andExpect(jsonPath("$[0].authorName").doesNotExist());
    }

    @Test
    @DisplayName("작성자만 고칠 수 있고, 지우기는 작성자와 관리자만 할 수 있다")
    void onlyTheAuthorEditsAndOnlyTheAuthorOrAdminDeletes() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        Long recipient = employeeId("홍길동");
        write(recipient, "김민수", "처음 쓴 말", false);
        Long messageId = profileMessageRepository.findAll().getFirst().getId();

        mockMvc.perform(messageBody(put(MESSAGE, recipient, messageId), "남의 글 고치기", false)
                        .with(testUser("이서연", "STAFF")).with(csrf()))
                .andExpect(jsonPath("$.detail").value("내가 남긴 한마디만 고칠 수 있어요."));
        mockMvc.perform(delete(MESSAGE, recipient, messageId).with(testUser("이서연", "STAFF")).with(csrf()))
                .andExpect(jsonPath("$.detail").value("내가 남긴 한마디만 지울 수 있어요."));
        mockMvc.perform(delete(MESSAGE, recipient, messageId).with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(jsonPath("$.detail").value("내가 남긴 한마디만 지울 수 있어요."));

        testClock.set(TODAY.atTime(9, 0));
        mockMvc.perform(messageBody(put(MESSAGE, recipient, messageId), "고친 말", true)
                        .with(testUser("김민수", "STAFF")).with(csrf()))
                .andExpect(status().isOk());
        ProfileMessage changed = profileMessageRepository.findById(messageId).orElseThrow();
        assertThat(changed.getContent()).isEqualTo("고친 말");
        assertThat(changed.isAnonymous()).isTrue();
        assertThat(changed.isEdited()).isTrue();
        mockMvc.perform(get(MESSAGES, recipient).with(testUser("김민수", "STAFF")))
                .andExpect(jsonPath("$[0].edited").value(true))
                .andExpect(jsonPath("$[0].mine").value(true))
                .andExpect(jsonPath("$[0].deletable").value(true));
        mockMvc.perform(get(MESSAGES, recipient).with(testUser("이서연", "STAFF")))
                .andExpect(jsonPath("$[0].mine").value(false))
                .andExpect(jsonPath("$[0].deletable").value(false));

        mockMvc.perform(delete(MESSAGE, recipient, messageId).with(testUser("admin", "ADMIN")).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        assertThat(profileMessageRepository.findAll()).isEmpty();
    }

    @Test
    @DisplayName("내 프로필, 빈 내용, 500자를 넘는 내용은 남길 수 없고 관리자는 쓰지 못한다")
    void rejectsOwnProfileBlankAndTooLongMessages() throws Exception {
        register("홍길동");
        register("김민수");
        Long recipient = employeeId("홍길동");

        write(recipient, "홍길동", "셀프 칭찬", false)
                .andExpect(jsonPath("$.detail").value("내 프로필에는 한마디를 남길 수 없어요."));
        write(recipient, "김민수", "  \r\n ", false)
                .andExpect(jsonPath("$.detail").value("한마디를 입력해주세요."));
        write(recipient, "김민수", "가".repeat(501), false)
                .andExpect(jsonPath("$.detail").value("한마디는 500자까지 쓸 수 있어요."));
        write(recipient, "김민수", "가\r\n".repeat(250).strip(), false)
                .andExpect(status().isCreated());
        mockMvc.perform(messageBody(post(MESSAGES, recipient), "관리자 한마디", false)
                        .with(testUser("admin", "ADMIN")).with(csrf()))
                .andExpect(status().isForbidden());
        assertThat(profileMessageRepository.findAll()).hasSize(1);
    }

    @Test
    @DisplayName("목록은 글을 HTML로 해석하지 않고 그대로 돌려준다")
    void returnsMessageContentAsPlainText() throws Exception {
        register("홍길동");
        register("김민수");
        Long recipient = employeeId("홍길동");
        write(recipient, "김민수", "<script>alert(1)</script>", false);

        mockMvc.perform(get(MESSAGES, recipient).with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$[0].content").value("<script>alert(1)</script>"));
        mockMvc.perform(get(MESSAGES, recipient)).andExpect(status().isUnauthorized());
    }

    private org.springframework.test.web.servlet.ResultActions write(Long recipient, String author, String content, boolean anonymous)
            throws Exception {
        testClock.set(LocalDateTime.ofInstant(testClock.instant(), testClock.getZone()).plusSeconds(1));
        return mockMvc.perform(messageBody(post(MESSAGES, recipient), content, anonymous)
                .with(testUser(author, "STAFF")).with(csrf()));
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder messageBody(
            org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request, String content, boolean anonymous)
            throws Exception {
        return request.contentType(MediaType.APPLICATION_JSON)
                .content(new com.fasterxml.jackson.databind.ObjectMapper()
                        .writeValueAsString(java.util.Map.of("content", content, "anonymous", anonymous)));
    }
}
