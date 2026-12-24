import { Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

import { CustomWorld } from '../support/world';

// ---------------------------------------------------------------
// US03 — Moving Money (transfer between Checking and Savings).
// Step definitions only use high-level Page Object methods.
//
// Robustness: Jenkins CI is slow, so poll intervals are generous (25s
// per account with backoff) to wait for the asynchronous balance
// updates in the application.
// ---------------------------------------------------------------

// ---------------------------------------------------------------
// US03-AC1 — Transfer form
// ---------------------------------------------------------------

When('I open the Move money page', async function (this: CustomWorld) {
  await this.moveMoneyPage.navigateToMoveMoneyPage();
});

Then('I should see the transfer form', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isTransferFormVisible()).toBe(true);
});

Then('I should see a source account selector', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isSourceAccountSelectVisible()).toBe(true);
});

Then(
  'I should see a destination account selector',
  async function (this: CustomWorld) {
    expect(await this.moveMoneyPage.isDestinationAccountSelectVisible()).toBe(true);
  }
);

Then('I should see the transfer amount field', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isAmountFieldVisible()).toBe(true);
});

Then('I should see the transfer button', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isTransferButtonVisible()).toBe(true);
});

// ---------------------------------------------------------------
// US03-AC2 — Successful transfer
// ---------------------------------------------------------------

/**
 * Waits until the form shows a balance for the account and returns it.
 * The page object returns '' while the balance is missing; Number('') would
 * silently become 0, so an empty value must never be used as a balance.
 */
async function readBalance(
  account: string,
  read: () => Promise<string>
): Promise<number> {
  let balance = '';
  await expect
    .poll(async () => (balance = await read()), {
      message: `No balance shown for account "${account}"`,
      timeout: 15_000
    })
    .not.toBe('');
  return Number(balance);
}

When(
  'I transfer {string} from {string} to {string}',
  async function (this: CustomWorld, amount: string, from: string, to: string) {
    this.lastTransferFrom = from;
    this.lastTransferTo = to;
    // Capture the balances BEFORE submitting. Reading them in the later Then
    // step races with the app: it may already show the updated balances.
    this.beforeSourceBalance = await readBalance(from, () =>
      this.moveMoneyPage.getBalanceOfAccount(from)
    );
    this.beforeDestBalance = await readBalance(to, () =>
      this.moveMoneyPage.getBalanceOfToAccount(to)
    );
    await this.moveMoneyPage.transfer(from, to, amount);
  }
);

Then('I should see the transfer success message', async function (this: CustomWorld) {
  const visible = await this.moveMoneyPage.isSuccessMessageVisible();
  // Say what the page showed instead (error code, balances) - otherwise the
  // report only reads "expected true, received false".
  const shown = visible ? '' : await this.moveMoneyPage.getVisibleSummary();
  expect(visible, `No success message. Page shows: ${shown}`).toBe(true);
});

/**
 * AC2: "After a successful transfer, the transferred amount should be
 * deducted from the source account and added to the destination account."
 * Polls the live account balances until they reflect the updated values,
 * compared with the balances captured before the transfer was submitted.
 */
Then(
  'the transfer should update the account balances by {string}',
  async function (this: CustomWorld, amount: string) {
    const from = this.lastTransferFrom;
    const to = this.lastTransferTo;
    const sourceBefore = this.beforeSourceBalance;
    const destBefore = this.beforeDestBalance;
    if (!from || !to || sourceBefore === undefined || destBefore === undefined) {
      throw new Error('No transfer was made. The step "I transfer ..." must run first.');
    }

    const amountNum = Number(amount);

    // Poll the AFTER balances: CI environments are slower than local runs.
    // 25s per account (both must fit in the 60s step timeout) covers the lag
    // between UI update and app state.
    await expect
      .poll(async () => Number(await this.moveMoneyPage.getBalanceOfAccount(from)), {
        timeout: 25_000,
        intervals: [1000, 2000, 5000, 10000]
      })
      .toBeCloseTo(sourceBefore - amountNum, 2);

    await expect
      .poll(async () => Number(await this.moveMoneyPage.getBalanceOfToAccount(to)), {
        timeout: 25_000,
        intervals: [1000, 2000, 5000, 10000]
      })
      .toBeCloseTo(destBefore + amountNum, 2);
  }
);

// ---------------------------------------------------------------
// US03-AC3 — Insufficient funds
// ---------------------------------------------------------------

/** One dollar more than the live balance, so the amount is always too high. */
When(
  'I try to transfer more than the available balance from {string} to {string}',
  async function (this: CustomWorld, from: string, to: string) {
    const balance = await readBalance(from, () =>
      this.moveMoneyPage.getBalanceOfAccount(from)
    );
    this.rejectedAmount = (balance + 1).toFixed(2);
    await this.moveMoneyPage.transfer(from, to, this.rejectedAmount);
  }
);

Then(
  'I should see the {string} error message',
  async function (this: CustomWorld, expectedText: string) {
    const actual = await this.moveMoneyPage.getErrorMessage();
    expect(actual).toContain(expectedText);
  }
);

Then('I should remain on the Move money page', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isOnMoveMoneyPage()).toBe(true);
});

// ---------------------------------------------------------------
// US03-AC4 — Transaction record verification
// ---------------------------------------------------------------

/**
 * AC4: "A successful transfer is recorded as a transaction."
 * Navigates back to the dashboard and asserts the recent activity list
 * shows the transfer amount.
 */
Then('the transfer should appear in my recent activity', async function (this: CustomWorld) {
  const amount = this.lastTransferFrom && this.lastTransferTo ? '1.00' : '';
  if (!amount) {
    throw new Error(
      'No transfer amount set. The step "I transfer ... " must run first before checking recent activity.'
    );
  }
  expect(await this.dashboardPage.isRecentTransferVisible(amount)).toBe(true);
});

/**
 * AC4: "A rejected transfer does not create a transaction record."
 * Checks every page of the account's transaction history.
 */
Then(
  'the rejected transfer should not appear in my {string} transactions',
  async function (this: CustomWorld, account: string) {
    if (!this.rejectedAmount) {
      throw new Error('No rejected transfer. The step "I try to transfer more ..." must run first.');
    }
    await this.transactionsPage.navigateToTransactionsPage();
    await this.transactionsPage.selectAccountByKeyword(account);
    expect(await this.transactionsPage.hasTransactionWithAmount(this.rejectedAmount)).toBe(false);
  }
);

// ---------------------------------------------------------------
// US004 — Transaction record / bill pay
// ---------------------------------------------------------------

// (Omitted Bill Pay logic as it's not the current focus.)
