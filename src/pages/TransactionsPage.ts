import type { Locator, Page } from 'playwright';

/**
 * Page Object for the Transactions (statements & history) page of ZincBank.
 *
 * Wraps the account selector, the balance readout and the transaction list
 * so step definitions can assert that a transfer was (or was not) recorded.
 *
 * Target application: ZincBank (https://zincbank.cydeo.io) - a simulated
 * bank for testing education.
 *
 * Locator contract: data-testid="{page}-{component}-{action|field}".
 * Known transaction ids (verified against the live app):
 *   transactions-view, transactions-account, transactions-balance,
 *   transactions-from, transactions-to, transactions-apply,
 *   transactions-period, transactions-statement, transactions-empty,
 *   transactions-total, transactions-prev, transactions-next
 */
export class TransactionsPage {
  private readonly page: Page;

  readonly view: Locator;
  readonly accountSelect: Locator;
  readonly balance: Locator;
  readonly emptyMessage: Locator;

  constructor(page: Page) {
    this.page = page;

    this.view = page.locator('[data-testid="transactions-view"]');
    this.accountSelect = page.locator('[data-testid="transactions-account"]');
    this.balance = page.locator('[data-testid="transactions-balance"]');
    this.emptyMessage = page.locator('[data-testid="transactions-empty"]');
  }

  /** Resolves the app root from BASE_URL (which points at /login). */
  private appBaseUrl(): string {
    const baseUrl = process.env.BASE_URL;
    if (!baseUrl) {
      throw new Error(
        'BASE_URL is not set. Copy .env.example to .env and fill in your BASE_URL.'
      );
    }
    return baseUrl.replace(/\/login\/?$/, '');
  }

  /** Opens the Transactions page via sidebar navigation (SPA-safe). */
  async navigateToTransactionsPage(): Promise<void> {
    const navTransactions = this.page.locator('[data-testid="nav-transactions"]');
    await navTransactions.waitFor({ state: 'visible', timeout: 15_000 });
    await navTransactions.click();
    await this.view.waitFor({ state: 'visible', timeout: 15_000 });
  }

  /** True when the transactions view (history) is visible. */
  async isViewVisible(): Promise<boolean> {
    return this.view.isVisible();
  }

  /** True when the page lists NO transactions at all. */
  async isEmptyStateVisible(): Promise<boolean> {
    try {
      await this.emptyMessage.waitFor({ state: 'visible', timeout: 5_000 });
      return true;
    } catch {
      return false;
    }
  }

  /** Returns the account option labels of the account selector. */
  async getAccountOptions(): Promise<string[]> {
    await this.accountSelect.waitFor({ state: 'visible', timeout: 15_000 });
    return this.accountSelect.locator('option').allTextContents();
  }

  /**
   * Selects the account whose label contains `keyword` (case-insensitive).
   */
  async selectAccountByKeyword(keyword: string): Promise<void> {
    const options = await this.getAccountOptions();
    const match = options.find((label) =>
      label.toLowerCase().includes(keyword.trim().toLowerCase())
    );
    if (!match) {
      throw new Error(
        `No account option containing "${keyword}" in [${options.join(', ')}]`
      );
    }
    await this.accountSelect.selectOption({ label: match });
  }

  /** True when some row in the transaction list contains `text`. */
  async isTransactionWithTextVisible(text: string): Promise<boolean> {
    try {
      await this.view
        .getByText(text, { exact: false })
        .first()
        .waitFor({ state: 'visible', timeout: 10_000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * True when a transaction with exactly this amount ("1234.50", either sign)
   * is listed on any page of the history. Only the Amount column (4th: Date,
   * Description, Type, Amount, Balance) counts.
   * Errors are NOT swallowed: an unreadable list must fail the test instead of
   * looking like "no such transaction".
   */
  async hasTransactionWithAmount(amount: string): Promise<boolean> {
    const formatted = Number(amount).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    const rows = this.view.locator('[data-testid^="txn-row-"]');
    const next = this.page.locator('[data-testid="transactions-next"]');

    for (;;) {
      // A new account has no transactions at all: the app shows an empty state.
      await rows.first().or(this.emptyMessage).first().waitFor({ state: 'visible', timeout: 15_000 });
      if (await this.emptyMessage.isVisible()) {
        return false;
      }
      const amounts = await rows.locator('td:nth-child(4)').allTextContents();
      if (amounts.some((text) => text.trim().replace(/^[+-]/, '') === `$${formatted}`)) {
        return true;
      }
      if ((await next.count()) === 0 || (await next.isDisabled())) {
        return false;
      }
      // Wait until the rows of the current page are really replaced.
      const firstRowId = await rows.first().getAttribute('data-testid');
      await next.click();
      await this.view
        .locator(`[data-testid="${firstRowId}"]`)
        .waitFor({ state: 'detached', timeout: 15_000 });
    }
  }
}
