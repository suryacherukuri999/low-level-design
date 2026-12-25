title: Design an app for shared bills
sum: Who paid, who used, who owes whom. One number per person is enough, and the sum of all numbers is always zero.
words: splitwise shared expenses split bill group balance debt settle up simplify equal exact percent rounding cents strategy ledger low level design
code: bills bills bills
---
Friends travel together. Anna pays the dinner, Ben the taxi, and in the end somebody must work out who gives how much to whom. You know this idea from the app Splitwise. Interviewers like the question, because it has a nice class design **and** a small algorithm at the end.

> ex: A week in a holiday house|After seven days nobody remembers who bought the bread for whom. But everybody can say two things: "I paid 120 and I used 80." So this person is **40 in plus**. Another one is 25 in minus. Write one number for each person. All plus and minus together make zero. And these numbers are all you need to settle up.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} How is a bill split? | "Equally, by percent, or with exact amounts." | a rule as an object
{hot} 10.00 by three? | "No cent may get lost." | count in cents, give the rest away
{good} Must I see who paid what? | "Yes, all bills." | keep every bill
{hot} Do I owe each person separately? | "No, as few payments as possible." | one number per person, then simplify
{good} Can Ben pay back only a part? | "Yes." | a payment is also an entry
{warm} Currencies, reminders, photos? | "Later." | leave out
::

## Name: the missing cent
::cells 10.00 for three people, in cents
row each 1000 / 3: 333, 333, 333
row sum: 999:hot
row with the rest: 334:new, 333, 333
row sum again: 1000:ok
note: 1000 divided by 3 is 333, rest 1. The first person gets the rest cent.
::

> warn: Never use `double` or `float` for money. 0.1 + 0.2 gives 0.30000000000000004. Count whole cents, then nothing can get lost by rounding.

Now look at the three ways to split. "Equal" means: everybody has the weight 1. "50, 30 and 20 percent" are weights too. So two classes do the work of three: **by weight** and **exact**.

## Draw
::uml The classes
Group:hl@0,0 | - balance: Map of person to cents | - bills: List | + add(bill) | + payBack(from, to, cents) | + settle(): List of Payment
record Bill:ok@1.6,0 | + payer, text | + cents: int | + parts: Map of person to cents
record Payment@3,0 | + from, to | + cents
interface Split:new@1.6,1.6 | + share(cents, people): Map
ByWeight@0.9,2.9 | weights 1,1,1 or 50,30,20
Exact@2.4,2.9 | amounts 4.00, 20.00
Group *--> 0..* Bill
Group ..> Payment: suggests
Bill ..> Split: parts come from
ByWeight ..|> Split
Exact ..|> Split
::

The bill stores the finished **parts**, not the rule. So the group does not know how a bill was split. It only reads "Anna 334, Ben 333, Cara 333".

::cells One number per person after three bills
row after: dinner 100.00 by Anna, taxi 60.00 by Ben, snacks 24.00 by Cara
row Anna: +66.66:ok, +36.66:ok, +32.66:ok
row Ben: -33.33:hot, +8.67:ok, -11.33:hot
row Cara: -33.33:hot, -45.33:hot, -21.33:hot
row sum: 0, 0, 0
note: The payer goes up by the whole bill, everybody goes down by the own part.
::

"The sum is always zero" is a rule that must hold after every step. Such a rule is called an **invariant**. It is the best test for this program.

::useq Ben pays the taxi
Ben:actor | s: ByWeight 50,30,20 | g: Group
0>1: share(6000, Anna, Ben, Cara)
1-->0: 3000, 1800, 1200
0: new Bill, parts make 6000
0>2: add(bill)
2>2: Ben +6000
2>2: Anna -3000, Ben -1800, Cara -1200
2-->0: ok
::

And when Ben gives Anna 5.00 back? That is a bill as well: "Ben paid 5.00, and it was all for Anna". No new code for the balance is needed.

## Write
```java
import java.util.*;

interface Split { Map<String, Integer> share(int cents, List<String> people); }

record ByWeight(List<Integer> weights) implements Split {
    static Split equal(int people) { return new ByWeight(Collections.nCopies(people, 1)); }
    static Split percent(Integer... percents) { return new ByWeight(List.of(percents)); }

    public Map<String, Integer> share(int cents, List<String> people) {
        if (people.size() != weights.size()) throw new IllegalArgumentException("weights?");
        int all = weights.stream().mapToInt(Integer::intValue).sum(), rest = cents;
        int[] parts = new int[people.size()];
        for (int i = 0; i < parts.length; i++) {
            parts[i] = cents * weights.get(i) / all;        // rounded down
            rest -= parts[i];
        }
        Map<String, Integer> result = new LinkedHashMap<>();
        for (int i = 0; i < parts.length; i++)              // one cent each for the first
            result.put(people.get(i), parts[i] + (i < rest ? 1 : 0));
        return result;
    }
}
record Exact(List<Integer> amounts) implements Split {
    public Map<String, Integer> share(int cents, List<String> people) {
        Map<String, Integer> result = new LinkedHashMap<>();
        for (int i = 0; i < people.size(); i++) result.put(people.get(i), amounts.get(i));
        return result;
    }
}

record Payment(String from, String to, int cents) { }

record Bill(String payer, String text, int cents, Map<String, Integer> parts) {
    Bill {
        int sum = parts.values().stream().mapToInt(Integer::intValue).sum();
        if (sum != cents) throw new IllegalArgumentException("parts make " + sum);
    }
}
```
```python
from collections.abc import Sequence
from dataclasses import dataclass
from threading import RLock, Thread
from typing import Protocol

class Split(Protocol):
    def share(self, cents: int, people: Sequence[str]) -> dict[str, int]: ...

class ByWeight:
    def __init__(self, *weights: int) -> None:
        self._weights = weights

    @classmethod
    def equal(cls, people: int) -> "ByWeight":
        return cls(*[1] * people)

    def share(self, cents: int, people: Sequence[str]) -> dict[str, int]:
        total = sum(self._weights)
        parts = [cents * w // total for w in self._weights]     # rounded down
        rest = cents - sum(parts)
        for i in range(rest):                   # one cent each for the first
            parts[i] += 1
        return dict(zip(people, parts, strict=True))

class Exact:
    def __init__(self, *amounts: int) -> None:
        self._amounts = amounts

    def share(self, cents: int, people: Sequence[str]) -> dict[str, int]:
        return dict(zip(people, self._amounts, strict=True))

@dataclass(frozen=True)
class Payment:
    sender: str
    to: str
    cents: int

@dataclass(frozen=True)
class Bill:
    payer: str
    text: str
    cents: int
    parts: dict[str, int]

    def __post_init__(self) -> None:
        total = sum(self.parts.values())
        if total != self.cents:
            raise ValueError(f"parts make {total}")
```

A bill checks itself when it is made. So a bill with a missing cent can never exist, no matter which split rule somebody invents later.

## Write: settle up with few payments
Do not ask "who paid for whom". Look only at the numbers. The one who is **deepest in minus** pays the one who is **highest in plus**, as much as fits. After each payment at least one of the two is at zero and out of the game. So 5 people need at most 4 payments.

::cells Settling up a group of five
row start: Anna +50:ok, Ben +20:ok, Cara -10:hot, Dev -25:hot, Eve -35:hot
row Eve pays Anna 35: +15:ok, +20:ok, -10:hot, -25:hot, 0
row Dev pays Ben 20: +15:ok, 0, -10:hot, -5:hot, 0
row Cara pays Anna 10: +5:ok, 0, 0, -5:hot, 0
row Dev pays Anna 5: 0, 0, 0, 0, 0
note: Four payments, and everybody is at zero.
::

```java
class Group {
    private final Map<String, Integer> balance = new TreeMap<>();   // plus: gets money
    private final List<Bill> bills = new ArrayList<>();

    Group(String... people) { for (String p : people) balance.put(p, 0); }

    synchronized void add(Bill b) {
        Set<String> people = balance.keySet();
        if (!people.contains(b.payer()) || !people.containsAll(b.parts().keySet()))
            throw new IllegalArgumentException("not all are in this group");
        balance.merge(b.payer(), b.cents(), Integer::sum);
        b.parts().forEach((who, part) -> balance.merge(who, -part, Integer::sum));
        bills.add(b);
    }
    void payBack(String from, String to, int cents) {
        add(new Bill(from, "paid back", cents, Map.of(to, cents)));
    }
    synchronized Map<String, Integer> balance() { return new TreeMap<>(balance); }

    List<Payment> settle() {
        Map<String, Integer> open = balance();
        List<Payment> payments = new ArrayList<>();
        while (true) {
            var minus = Collections.min(open.entrySet(), Map.Entry.comparingByValue());
            var plus = Collections.max(open.entrySet(), Map.Entry.comparingByValue());
            int cents = Math.min(-minus.getValue(), plus.getValue());
            if (cents == 0) return payments;
            payments.add(new Payment(minus.getKey(), plus.getKey(), cents));
            minus.setValue(minus.getValue() + cents);
            plus.setValue(plus.getValue() - cents);
        }
    }
}
```
```python
class Group:
    def __init__(self, *people: str) -> None:
        self._balance = dict.fromkeys(sorted(people), 0)        # plus: gets money
        self._bills: list[Bill] = []
        self._lock = RLock()

    def add(self, b: Bill) -> None:
        with self._lock:
            if not {b.payer, *b.parts} <= self._balance.keys():
                raise ValueError("not all are in this group")
            self._balance[b.payer] += b.cents
            for who, part in b.parts.items():
                self._balance[who] -= part
            self._bills.append(b)

    def pay_back(self, sender: str, to: str, cents: int) -> None:
        self.add(Bill(sender, "paid back", cents, {to: cents}))

    def balance(self) -> dict[str, int]:
        with self._lock:
            return dict(self._balance)

    def settle(self) -> list[Payment]:
        left = self.balance()
        payments: list[Payment] = []
        while True:
            minus = min(left, key=lambda p: left[p])
            plus = max(left, key=lambda p: left[p])
            cents = min(-left[minus], left[plus])
            if cents == 0:
                return payments
            payments.append(Payment(minus, plus, cents))
            left[minus] += cents
            left[plus] -= cents
```

```java
List<String> all = List.of("Anna", "Ben", "Cara");
Group trip = new Group("Anna", "Ben", "Cara");
trip.add(new Bill("Anna", "dinner", 10000, ByWeight.equal(3).share(10000, all)));
trip.add(new Bill("Ben", "taxi", 6000, ByWeight.percent(50, 30, 20).share(6000, all)));
trip.add(new Bill("Cara", "snacks", 2400,
    new Exact(List.of(400, 2000)).share(2400, List.of("Anna", "Ben"))));
trip.balance().forEach((who, cents) -> System.out.println(who + " " + cents));
for (Payment p : trip.settle())
    System.out.println(p.from() + " pays " + p.to() + " " + p.cents());
trip.payBack("Ben", "Anna", 1000);
System.out.println("Ben is at " + trip.balance().get("Ben"));
try { new Bill("Ben", "tea", 500, Map.of("Anna", 200, "Ben", 200)); }
catch (IllegalArgumentException e) { System.out.println("no bill: " + e.getMessage()); }

Thread[] phones = new Thread[4];
for (int t = 0; t < 4; t++) {
    phones[t] = new Thread(() -> {
        for (int i = 1; i <= 500; i++)
            trip.add(new Bill("Cara", "bread", i, ByWeight.equal(3).share(i, all)));
    });
    phones[t].start();
}
for (Thread p : phones) p.join();
int sum = trip.balance().values().stream().mapToInt(Integer::intValue).sum();
System.out.println("after 2000 more bills the sum is " + sum);
```
```python
everybody = ("Anna", "Ben", "Cara")
trip = Group(*everybody)
trip.add(Bill("Anna", "dinner", 10000, ByWeight.equal(3).share(10000, everybody)))
trip.add(Bill("Ben", "taxi", 6000, ByWeight(50, 30, 20).share(6000, everybody)))
trip.add(Bill("Cara", "snacks", 2400, Exact(400, 2000).share(2400, ("Anna", "Ben"))))
for who, cents in trip.balance().items():
    print(who, cents)
for p in trip.settle():
    print(f"{p.sender} pays {p.to} {p.cents}")
trip.pay_back("Ben", "Anna", 1000)
print("Ben is at", trip.balance()["Ben"])
try:
    Bill("Ben", "tea", 500, {"Anna": 200, "Ben": 200})
except ValueError as error:
    print("no bill:", error)

def buy_bread() -> None:
    for i in range(1, 501):
        trip.add(Bill("Cara", "bread", i, ByWeight.equal(3).share(i, everybody)))

phones = [Thread(target=buy_bread) for _ in range(4)]
for phone in phones:
    phone.start()
for phone in phones:
    phone.join()
print("after 2000 more bills the sum is", sum(trip.balance().values()))
```
```text
Anna 3266
Ben -1133
Cara -2133
Cara pays Anna 2133
Ben pays Anna 1133
Ben is at -133
no bill: parts make 400
after 2000 more bills the sum is 0
```

## Change
One lock per group is enough: payer and all parts change together, so nobody sees a sum that is not zero. Two groups never wait for each other.

> note: Is this the smallest number of payments? It is never more than "people minus one". The very smallest number is a hard puzzle (you would have to find small teams that are even among themselves). Say this sentence, it shows that you know the limit of your method.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} "Ben had two pizzas" | weights 1, 2, 1. No new class
{good} Tell all about a new bill | listeners, see [Observer](observer.html)
{tcp} "I only want to owe people who paid for me" | one number per **pair** of people instead of per person, and no simplifying
{tcp} Correct an old bill | add the opposite bill, then the right one. Never change the past
{warm} Rent every month | a timer that adds the same bill, see [Task scheduler](design-task-scheduler.html)
::

## How to say it
> "A bill has a payer, an amount in cents, and the part of each person. How the parts are made is a strategy, and the bill checks that they add up. The group keeps one balance per person. The payer goes up, everybody goes down by the own part, so the sum is always zero. To settle up, the deepest minus pays the highest plus, until all are at zero. That takes at most one payment less than there are people."

## The official words
| They say | It means |
| **Expense** | The official word for a bill that people share |
| **Debt** | What one person owes |
| **Ledger** | The book with all bills and payments |
| **Debt simplification** | Settling up with few payments |
| **Greedy algorithm** | Always take the biggest plus and the deepest minus next |
| **Rounding error** | The cent that gets lost when 10.00 is divided by three |

!! Whole cents, and the rest cents are given away. The parts always add up.
!! One balance per person. The sum of all is zero, always.
!! Settle up: deepest minus pays highest plus. At most n - 1 payments.

?? How do you split 10.00 between three people?
333 cents each, and the one cent that is left goes to the first person: 334, 333, 333. The sum is 1000 again.
?? Why is one number per person enough?
To settle up you only have to know who is in plus and who in minus. From whom the money comes does not matter for the result.
?? How do you store that Ben gave Anna 5.00 back?
As a bill: Ben paid 500 cents, and the whole part is Anna's. The balances change in the right way without new code.
?? Why do 5 people never need more than 4 payments?
Each payment brings at least one person to zero. The last payment brings two people to zero at once.
?? Which rule must be true after every bill?
The sum of all balances is zero. If it is not, a cent was lost or somebody was forgotten.
