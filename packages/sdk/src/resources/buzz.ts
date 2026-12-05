import type { HttpClient } from '../http.js';
import { enc } from '../path.js';
import type {
  BuzzEndResult,
  BuzzPressResult,
  BuzzRuntime,
} from '../types.js';

/** 抢答：开始 / 结束 / 下一轮，以及队员按钮抢答。 */
export class BuzzApi {
  constructor(private readonly http: HttpClient) {}

  start(projectId: string): Promise<BuzzRuntime> {
    return this.http.request<BuzzRuntime>(
      'POST',
      `/projects/${enc(projectId)}/buzz/start`,
    );
  }

  end(projectId: string): Promise<BuzzEndResult> {
    return this.http.request<BuzzEndResult>(
      'POST',
      `/projects/${enc(projectId)}/buzz/end`,
    );
  }

  /** 结束当前轮（写入历史）并立即开始下一轮。 */
  next(projectId: string): Promise<BuzzRuntime> {
    return this.http.request<BuzzRuntime>(
      'POST',
      `/projects/${enc(projectId)}/buzz/next`,
    );
  }

  /**
   * 队员按钮抢答。只有本轮第一个有效请求会返回 `won: true`；
   * 需要队员账号令牌，且按钮已在人员功能菜单中配置。
   */
  press(projectId: string, buttonId: string): Promise<BuzzPressResult> {
    return this.http.request<BuzzPressResult>(
      'POST',
      `/projects/${enc(projectId)}/buzz/press`,
      { body: { buttonId } },
    );
  }
}
