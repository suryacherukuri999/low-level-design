title: Design a cash machine (ATM)
sum: Card, PIN, money. The states are easy. The hard part is the order of three steps, so that nobody loses money.
words: ATM cash machine card PIN withdraw notes denominations dispenser bank account state all or nothing compensation chain low level design
code: atm atm
---
You put your card in, type your PIN, choose 60, and get the notes. ATM means *automated teller machine*, a teller is the person at the bank's counter. This design is about **trust**: the money must leave the account and the machine together, or not at all.

> ex: Changing money for a friend|A friend wants 60 from their account that you look after. In which order do you work? First you look in your wallet: *can* I pay 60 with my notes? Then you write 60 off their account. Then you hand over the notes. If you do it in another order, one of you may lose money when something goes wrong in the middle.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} What can people do? | "Take money out. The rest later." | one action now, room for more
{hot} Which notes are inside? | "50, 20 and 10. They can run out." | the machine must plan the notes
{hot} Who knows PIN and balance? | "The bank. The machine only asks." | an interface `Bank`
{good} Wrong PIN? | "Three tries, then keep the card." | a counter
{hot} What if the notes get stuck? | "The money goes back to the account." | a step that undoes the booking
{tcp} One card, two machines at once? | "Possible." | the lock belongs to the bank
::

## Draw the states
::state One customer
s:start@0,0 | NO_CARD@1,0 | CARD_IN:hl@2.6,0 | READY:ok@4.2,0
s > NO_CARD
NO_CARD > CARD_IN: card
CARD_IN > READY: PIN right
CARD_IN > CARD_IN: PIN wrong
CARD_IN > NO_CARD: cancel, or third wrong PIN
READY > READY: take money
READY > NO_CARD: card out
::

In the [vending machine](design-vending-machine.html) the same button had many meanings, so each state became a class. Here each button **always means the same**, it is only allowed or not allowed. Then a simple guard in one line is enough: `expect(READY)`. Say this comparison aloud. It shows that you choose a pattern for a reason.

## The notes: the greedy trap
Everybody begins with the biggest note: 50, then 20, then 10. This is called **greedy**. Look what happens when the machine has one 50, three 20 and no 10, and Anna wants 60:

::cells 60 from one 50 and three 20
row greedy: 50:hot, 10 missing:hot
row better: 20:ok, 20:ok, 20:ok
note: Greedy takes the 50 and is then stuck. Three times 20 would have been possible.
::

So the plan must be able to **step back**: try one 50. If the rest does not work, try zero of them.

::tree How the plan is found
60, try notes of 50
  one 50, rest 10*
    no 10 left: step back*
  no 50, rest 60
    three 20, rest 0: found
::

## Draw the classes
::uml Three partners
Atm:hl@0,0.4 | - step: Step | - card: String | - tries: int | + insertCard(card) | + enterPin(pin) | + withdraw(amount) | + takeCard()
interface Bank:new@2,0 | + checkPin(card, pin): boolean | + withdraw(card, amount): boolean | + putBack(card, amount)
CashBox:new@2,1.1 | - notes: Map of value to count | + plan(amount): Map or nothing | + remove(plan)
interface Slot:new@2,2 | + give(notes): boolean
Atm --> 1 Bank: asks
Atm *--> 1 CashBox
Atm --> 1 Slot: moves notes
::

`Bank` and `Slot` are interfaces, because the real ones are far away or made of metal. In the test we use a bank with a map and a slot that gets stuck when we want.

## The order of the steps
::stack What if something breaks in the middle?
cols: order | what can go wrong
{hot} Give notes, then book | the network breaks after the notes: the customer has money for free
{warm} Book, then look into the box | the box cannot pay 60: money is gone, no notes
{good} Plan notes, book, give, and undo if stuck | each break has an answer
::

::activity withdraw(60)
s:start@0,0 | plan possible?:d@1,0 | bank books it?:d@2.4,0 | give the notes:hl@3.8,0
no such notes:bad@1,1.2 | not enough money:bad@2.4,1.2 | stuck?:d@3.8,1.2
put money back:bad@2.4,2.4 | done:ok@3.8,2.4
s > plan possible?
plan possible? > no such notes: no
plan possible? > bank books it?: yes
bank books it? > not enough money: no
bank books it? > give the notes: yes
give the notes > stuck?
stuck? > put money back: yes
stuck? > done: no
::

The step "put money back" is called a **compensation**: you cannot take back time, but you can do the opposite.

## Write
```java
import java.util.*;

class CashBox {
    private final Map<Integer, Integer> notes = new TreeMap<>(Comparator.reverseOrder());
    CashBox(Map<Integer, Integer> notes) { this.notes.putAll(notes); }

    Optional<Map<Integer, Integer>> plan(int amount) {
        return plan(amount, List.copyOf(notes.keySet()), 0);
    }
    private Optional<Map<Integer, Integer>> plan(int rest, List<Integer> values, int i) {
        if (rest == 0) return Optional.of(new TreeMap<>(Comparator.reverseOrder()));
        if (i == values.size()) return Optional.empty();
        int value = values.get(i);
        for (int n = Math.min(rest / value, notes.get(value)); n >= 0; n--) {   // step back
            Optional<Map<Integer, Integer>> found = plan(rest - n * value, values, i + 1);
            if (found.isPresent()) {
                if (n > 0) found.get().put(value, n);
                return found;
            }
        }
        return Optional.empty();
    }
    void remove(Map<Integer, Integer> plan) {
        plan.forEach((value, n) -> notes.merge(value, -n, Integer::sum));
    }
}

interface Bank {
    boolean checkPin(String card, String pin);
    boolean withdraw(String card, int amount);            // looks and books in one step
    void putBack(String card, int amount);
}
interface Slot { boolean give(Map<Integer, Integer> notes); }
```
```python
from abc import ABC, abstractmethod
from collections.abc import Callable
from enum import Enum

Notes = dict[int, int]  # value -> how many

class CashBox:
    def __init__(self, notes: Notes) -> None:
        self._notes = dict(sorted(notes.items(), reverse=True))

    def plan(self, amount: int) -> Notes | None:
        return self._plan(amount, list(self._notes))

    def _plan(self, rest: int, values: list[int]) -> Notes | None:
        if rest == 0:
            return {}
        if not values:
            return None
        value = values[0]
        for n in range(min(rest // value, self._notes[value]), -1, -1):  # step back
            found = self._plan(rest - n * value, values[1:])
            if found is not None:
                return ({value: n} if n else {}) | found
        return None

    def remove(self, plan: Notes) -> None:
        for value, n in plan.items():
            self._notes[value] -= n

class Bank(ABC):
    @abstractmethod
    def check_pin(self, card: str, pin: str) -> bool: ...
    @abstractmethod
    def withdraw(self, card: str, amount: int) -> bool: ...  # looks and books in one step
    @abstractmethod
    def put_back(self, card: str, amount: int) -> None: ...

Slot = Callable[[Notes], bool]  # False = stuck
```

Now the machine. `withdraw` is the picture from above, line by line.

```java
enum Step { NO_CARD, CARD_IN, READY }

class Atm {
    private final Bank bank;
    private final CashBox box;
    private final Slot slot;
    private Step step = Step.NO_CARD;
    private String card;
    private int tries;

    Atm(Bank bank, CashBox box, Slot slot) {
        this.bank = bank;
        this.box = box;
        this.slot = slot;
    }

    synchronized void insertCard(String card) {
        expect(Step.NO_CARD);
        this.card = card;
        tries = 0;
        step = Step.CARD_IN;
    }
    synchronized String enterPin(String pin) {
        expect(Step.CARD_IN);
        if (bank.checkPin(card, pin)) { step = Step.READY; return "welcome"; }
        if (++tries < 3) return "wrong PIN";
        step = Step.NO_CARD;
        return "card is kept";
    }
    synchronized String withdraw(int amount) {
        expect(Step.READY);
        Optional<Map<Integer, Integer>> plan = box.plan(amount);          // 1. possible?
        if (amount <= 0 || plan.isEmpty()) return "cannot pay " + amount;
        if (!bank.withdraw(card, amount)) return "not enough money";      // 2. book
        if (!slot.give(plan.get())) {                                     // 3. give
            bank.putBack(card, amount);                                   // or undo step 2
            return "notes are stuck, money is back";
        }
        box.remove(plan.get());
        return "take your notes " + plan.get();
    }
    synchronized void takeCard() {
        expect(Step.CARD_IN, Step.READY);
        step = Step.NO_CARD;
    }
    private void expect(Step... allowed) {
        if (!List.of(allowed).contains(step))
            throw new IllegalStateException("not now: " + step);
    }
}

class SmallBank implements Bank {
    private final Map<String, Integer> balance = new HashMap<>(Map.of("anna", 200));
    public boolean checkPin(String card, String pin) { return pin.equals("1234"); }
    public synchronized boolean withdraw(String card, int amount) {
        if (balance.get(card) < amount) return false;
        balance.merge(card, -amount, Integer::sum);
        return true;
    }
    public synchronized void putBack(String card, int amount) {
        balance.merge(card, amount, Integer::sum);
    }
}

Iterator<Boolean> works = List.of(true, true, false, true).iterator();
CashBox box = new CashBox(Map.of(50, 2, 20, 4));
Atm atm = new Atm(new SmallBank(), box, notes -> works.next());
atm.insertCard("anna");
System.out.println(atm.enterPin("0000"));
System.out.println(atm.enterPin("1234"));
for (int amount : List.of(60, 25, 70, 50, 50, 40))
    System.out.println(amount + ": " + atm.withdraw(amount));
atm.takeCard();
try { atm.withdraw(10); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }
```
```python
from threading import Lock

class Step(Enum):
    NO_CARD = 1
    CARD_IN = 2
    READY = 3

class Atm:
    def __init__(self, bank: Bank, box: CashBox, slot: Slot) -> None:
        self._bank, self._box, self._slot = bank, box, slot
        self._step = Step.NO_CARD
        self._card = ""
        self._tries = 0
        self._lock = Lock()

    def insert_card(self, card: str) -> None:
        with self._lock:
            self._expect(Step.NO_CARD)
            self._card = card
            self._tries = 0
            self._step = Step.CARD_IN

    def enter_pin(self, pin: str) -> str:
        with self._lock:
            self._expect(Step.CARD_IN)
            if self._bank.check_pin(self._card, pin):
                self._step = Step.READY
                return "welcome"
            self._tries += 1
            if self._tries < 3:
                return "wrong PIN"
            self._step = Step.NO_CARD
            return "card is kept"

    def withdraw(self, amount: int) -> str:
        with self._lock:
            self._expect(Step.READY)
            plan = self._box.plan(amount)  # 1. possible?
            if amount <= 0 or plan is None:
                return f"cannot pay {amount}"
            if not self._bank.withdraw(self._card, amount):  # 2. book
                return "not enough money"
            if not self._slot(plan):  # 3. give
                self._bank.put_back(self._card, amount)  # or undo step 2
                return "notes are stuck, money is back"
            self._box.remove(plan)
            notes = ", ".join(f"{value}={n}" for value, n in plan.items())
            return f"take your notes {{{notes}}}"

    def take_card(self) -> None:
        with self._lock:
            self._expect(Step.CARD_IN, Step.READY)
            self._step = Step.NO_CARD

    def _expect(self, *allowed: Step) -> None:
        if self._step not in allowed:
            raise ValueError(f"not now: {self._step.name}")

class SmallBank(Bank):
    def __init__(self) -> None:
        self._balance = {"anna": 200}
        self._lock = Lock()

    def check_pin(self, card: str, pin: str) -> bool:
        return pin == "1234"

    def withdraw(self, card: str, amount: int) -> bool:
        with self._lock:
            if self._balance[card] < amount:
                return False
            self._balance[card] -= amount
            return True

    def put_back(self, card: str, amount: int) -> None:
        with self._lock:
            self._balance[card] += amount

works = iter([True, True, False, True])
box = CashBox({50: 2, 20: 4})
atm = Atm(SmallBank(), box, lambda notes: next(works))
atm.insert_card("anna")
print(atm.enter_pin("0000"))
print(atm.enter_pin("1234"))
for amount in (60, 25, 70, 50, 50, 40):
    print(f"{amount}: {atm.withdraw(amount)}")
atm.take_card()
try:
    atm.withdraw(10)
except ValueError as e:
    print(e)
```
```text
wrong PIN
welcome
60: take your notes {20=3}
25: cannot pay 25
70: take your notes {50=1, 20=1}
50: notes are stuck, money is back
50: take your notes {50=1}
40: cannot pay 40
not now: NO_CARD
```

Follow the notes: at the start two 50 and four 20. 60 takes three 20, because greedy would get stuck. 70 takes one 50 and the last 20. The stuck 50 stays in the box, the next try takes it. Then the box is empty, so 40 is not possible.

## Change: two machines, one account
Anna and Ben share an account with 100. Both take 100, at two machines, in the same second. A lock inside the machine does **not** help here, because there are two machines. The lock must be where the money is: in the bank. That is why `withdraw` looks *and* books in **one** step. Two separate calls, "how much is there?" and "book 100", would be the famous gap from [two people at once](concurrency.html).

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Show the balance | the bank gets `balance(card)`, the machine one more method with the guard
{good} Paying in | the box gets `add(notes)`, the bank gets `deposit(card, amount)`
{tcp} The network breaks while booking | was it booked or not? Send each booking with a number of its own, so the bank can ignore the second one
{tcp} At most 500 a day | a rule in the bank, not in the machine
{tcp} Prefer small notes | the plan becomes a [Strategy](strategy.html)
{warm} Notes handled by one object per value | a [chain](chain-of-responsibility.html): 50 passes the rest to 20, 20 to 10. Nice, but it has the greedy trap
::

## How to say it
> "Three states, and each button always means the same, so a guard is enough. For a withdrawal I plan the notes first, then the bank checks and books in one step, then the notes come out. If they get stuck, I book the money back. The plan steps back when the biggest note leads to a dead end."

## The official words
| They say | It means |
| **Authentication** | Checking who you are, here with card and PIN |
| **Denomination** | The value of a note: 50, 20 or 10 |
| **Cash dispenser** | The part that hands out the notes |
| **Backtracking** | Step back and try another way when the plan is stuck |
| **Atomic** | Looking at the balance and booking are one step |
| **Idempotent** | The same booking sent twice counts only once |

!! Order: plan the notes, book, give. If giving fails, do the opposite of the booking.
!! Greedy can fail. The plan must be able to step back.
!! The lock belongs where the money is: in the bank, not in the machine.

?? Why is greedy not always right?
With one 50 and three 20, greedy takes the 50 for 60 and cannot pay the remaining 10. Three 20 would work.
?? Why must the machine plan the notes before booking?
If it cannot pay the amount, the account would already be charged. Planning first avoids that.
?? What is a compensation?
A step that does the opposite of an earlier step, for example putting the money back after the notes got stuck.
?? Why are state classes not needed here?
Each button always means the same. It is only allowed or not allowed, and one guard line per method checks that.
?? Two people use the same account at two machines. Who prevents a mistake?
The bank. Its withdraw checks the balance and books in one step under a lock.
