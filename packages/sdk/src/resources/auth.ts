import type { Http } from "../http";
import type {
  AuthTokens,
  LoginInput,
  RegisterInput,
  User,
} from "../types";

export class AuthResource {
  constructor(private readonly http: Http) {}

  register(input: RegisterInput): Promise<AuthTokens> {
    return this.http.post<AuthTokens>("/auth/register", input);
  }

  login(input: LoginInput): Promise<AuthTokens> {
    return this.http.post<AuthTokens>("/auth/login", input);
  }

  refresh(refreshToken: string): Promise<AuthTokens> {
    return this.http.post<AuthTokens>("/auth/refresh", {
      refresh_token: refreshToken,
    });
  }

  me(): Promise<User> {
    return this.http.get<User>("/auth/me");
  }
}
