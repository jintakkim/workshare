import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import { clsx } from "clsx";
import { useState, type SyntheticEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import welfareCenter from "@/assets/images/welfare-center.webp";
import { getErrorMessage } from "@/shared/api";
import { PasswordInput } from "@/shared/ui/PasswordInput";
import { notify } from "@/shared/ui/notify";

import styles from "./LoginPage.module.css";
import { getHomePath, useLogin } from "./session";

const LOGIN_FAILURE_MESSAGE = "이름 또는 비밀번호를 확인해주세요.";

const credentialsSchema = z.object({
  name: z.string().trim().min(1),
  password: z.string().min(1),
});
type CredentialsForm = z.infer<typeof credentialsSchema>;

export function LoginPage({ returnPath }: { returnPath?: string | undefined }) {
  const login = useLogin();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const [artReady, setArtReady] = useState(false);
  const { register, handleSubmit } = useForm<CredentialsForm>({
    resolver: zodResolver(credentialsSchema),
    shouldFocusError: true,
  });

  // The loading line stays up until the first screen has loaded and replaced this one.
  const signingIn = login.isPending || login.isSuccess;

  const submit = handleSubmit(
    (credentials) => {
      login.mutate(credentials, {
        onSuccess: (session) => {
          if (returnPath) void navigate({ href: returnPath, replace: true });
          else void navigate({ to: getHomePath(session), replace: true });
        },
        onError: (error) => {
          setFailed(true);
          notify.error(getErrorMessage(error));
        },
      });
    },
    () => {
      setFailed(true);
      notify.error(LOGIN_FAILURE_MESSAGE);
    },
  );

  // The illustration fades in only once decoded, so a slow connection never shows it half painted.
  const revealArt = (event: SyntheticEvent<HTMLImageElement>) => {
    const reveal = () => {
      setArtReady(true);
    };
    event.currentTarget.decode().then(reveal, reveal);
  };

  return (
    <main className={clsx(styles.page, failed && styles.failed, signingIn && styles.signingIn)}>
      <h1 className={styles.wordmark} aria-label="장복인간">
        장복인간
      </h1>
      <figure className={clsx(styles.art, artReady && styles.artReady)}>
        <img
          src={welfareCenter}
          width={840}
          height={630}
          alt=""
          decoding="async"
          fetchPriority="high"
          onLoad={revealArt}
          onError={() => {
            setArtReady(true);
          }}
        />
      </figure>
      <div className={styles.stage}>
        <section className={styles.formPanel} aria-labelledby="login-title" inert={signingIn}>
          <h2 id="login-title">근무자 로그인</h2>
          <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
            <label htmlFor="login-name">이름</label>
            <input
              id="login-name"
              className={styles.nameInput}
              autoComplete="username"
              placeholder="등록한 이름"
              maxLength={30}
              spellCheck={false}
              autoCapitalize="none"
              {...register("name")}
            />
            <label htmlFor="login-password">비밀번호</label>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              placeholder="비밀번호 입력"
              {...register("password")}
            />
            <button className={styles.submit} type="submit" disabled={signingIn}>
              로그인
            </button>
          </form>
        </section>
        {signingIn && (
          <div className={styles.loading} role="status" aria-live="polite">
            <p>업무 일정을 불러오는 중…</p>
            <span className={styles.loadingBar} aria-hidden="true">
              <span />
            </span>
          </div>
        )}
      </div>
    </main>
  );
}
