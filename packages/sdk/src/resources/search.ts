import type { Http } from "../http";
import type { SearchInput, SearchResult } from "../types";

export class SearchResource {
  constructor(private readonly http: Http) {}

  query(input: SearchInput): Promise<SearchResult[]> {
    return this.http.post<SearchResult[]>("/search", input);
  }
}
