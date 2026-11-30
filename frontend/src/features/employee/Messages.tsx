import { useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useState } from "react";

import { getErrorMessage } from "@/shared/api";
import { AppLink } from "@/shared/ui/AppLink";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { notify } from "@/shared/ui/notify";

import { messagesQueryOptions, useDeleteMessage, useEditMessage, useWriteMessage, type Message } from "./api";
import styles from "./Profile.module.css";

const MAX_LENGTH = 500;

interface MessagesProps {
  recipientId: number;
  recipientName: string;
  canWrite: boolean;
}

export function Messages({ recipientId, recipientName, canWrite }: MessagesProps) {
  const { data: messages = [] } = useQuery(messagesQueryOptions(recipientId));
  const write = useWriteMessage(recipientId);

  return (
    <Card className={styles.card} aria-labelledby="messages-title">
      <h2 id="messages-title">한마디</h2>
      {canWrite && (
        <Composer
          placeholder={`${recipientName} 님에게 한마디 남겨 주세요`}
          submitLabel="남기기"
          pending={write.isPending}
          onSubmit={(content, anonymous, done) => {
            write.mutate(
              { content, anonymous },
              {
                onSuccess: () => {
                  done();
                  notify.success("한마디를 남겼어요.");
                },
                onError: (error) => notify.error(getErrorMessage(error)),
              },
            );
          }}
        />
      )}
      {messages.length === 0 ? (
        <p className={styles.hint}>아직 남긴 한마디가 없어요.</p>
      ) : (
        <ul className={styles.messages}>
          {messages.map((message) => (
            <MessageItem key={message.id} recipientId={recipientId} message={message} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function MessageItem({ recipientId, message }: { recipientId: number; message: Message }) {
  const [editing, setEditing] = useState(false);
  const edit = useEditMessage(recipientId);
  const remove = useDeleteMessage(recipientId);
  const author =
    message.anonymous || message.authorId === null ? null : { id: message.authorId, name: message.authorName ?? "" };

  return (
    <li className={clsx(styles.message, message.mine && styles.mine)}>
      <header className={styles.messageHeader}>
        {author ? (
          <AppLink className={styles.author} href={`/employees/${author.id}`}>
            <Avatar
              employeeId={author.id}
              name={author.name}
              photoVersion={message.authorPhotoVersion}
              className={styles.messageAvatar}
            />
            <strong>{author.name}</strong>
          </AppLink>
        ) : (
          <span className={styles.author}>
            <span className={clsx(styles.messageAvatar, styles.anonymous)} aria-hidden="true">
              ?
            </span>
            <strong>익명</strong>
          </span>
        )}
        <span className={styles.meta}>
          <time dateTime={message.writtenAt}>
            {format(new Date(message.writtenAt), "M월 d일 a h:mm", { locale: ko })}
          </time>
          {message.edited && " · 수정됨"}
          {message.mine && " · 내가 쓴 글"}
        </span>
      </header>
      {editing ? (
        <Composer
          initialContent={message.content}
          initialAnonymous={message.anonymous}
          submitLabel="저장"
          pending={edit.isPending}
          onCancel={() => {
            setEditing(false);
          }}
          onSubmit={(content, anonymous) => {
            edit.mutate(
              { messageId: message.id, content, anonymous },
              {
                onSuccess: () => {
                  setEditing(false);
                  notify.success("한마디를 고쳤어요.");
                },
                onError: (error) => notify.error(getErrorMessage(error)),
              },
            );
          }}
        />
      ) : (
        <p className={styles.content}>{message.content}</p>
      )}
      {!editing && (message.mine || message.deletable) && (
        <div className={styles.messageActions}>
          {message.mine && (
            <Button
              variant="quiet"
              onClick={() => {
                setEditing(true);
              }}
            >
              수정
            </Button>
          )}
          {message.deletable && (
            <Button
              variant="quiet"
              disabled={remove.isPending}
              onClick={() => {
                if (!window.confirm("이 한마디를 지울까요?")) return;
                remove.mutate(message.id, {
                  onSuccess: () => notify.success("한마디를 지웠어요."),
                  onError: (error) => notify.error(getErrorMessage(error)),
                });
              }}
            >
              삭제
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

interface ComposerProps {
  placeholder?: string;
  initialContent?: string;
  initialAnonymous?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (content: string, anonymous: boolean, done: () => void) => void;
  onCancel?: () => void;
}

function Composer({
  placeholder,
  initialContent = "",
  initialAnonymous = false,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: ComposerProps) {
  const [content, setContent] = useState(initialContent);
  const [anonymous, setAnonymous] = useState(initialAnonymous);
  const empty = content.trim().length === 0;
  return (
    <form
      className={styles.composer}
      onSubmit={(event) => {
        event.preventDefault();
        if (empty) return;
        onSubmit(content, anonymous, () => {
          setContent("");
          setAnonymous(false);
        });
      }}
    >
      <textarea
        rows={3}
        maxLength={MAX_LENGTH}
        value={content}
        placeholder={placeholder}
        aria-label={placeholder ?? "한마디 고치기"}
        onChange={(event) => {
          setContent(event.target.value);
        }}
      />
      <div className={styles.composerBar}>
        <label className={styles.anonymousToggle}>
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(event) => {
              setAnonymous(event.target.checked);
            }}
          />
          익명으로
        </label>
        <span className={styles.counter}>
          {content.length} / {MAX_LENGTH}
        </span>
        {onCancel && (
          <Button variant="quiet" onClick={onCancel}>
            취소
          </Button>
        )}
        <Button type="submit" className={styles.composerSubmit} disabled={empty || pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
