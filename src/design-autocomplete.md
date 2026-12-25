title: Design search suggestions
sum: You type "pas" and see pasta, pasta salad, pastry. A tree of letters finds them in a few steps, and a small rule object decides the order.
words: autocomplete search suggestions typeahead trie prefix tree ranking strategy top k node children count low level design
code: auto auto
---
You type a few letters into a search box, and under it appear the three most likely words. This must happen after **every key**, so it has to be fast. The question tests one data structure, the **trie**, and one clean cut: finding words is one job, ordering them is another.

> ex: Stairs in a tall house|A strange house has a door for each letter on every floor. To visit "pan" you take door P, then door A, then door N. "Pasta" uses the same first two doors. If somebody says "PA", you walk only two floors, and everything above that place is a possible answer. The rest of the house does not interest you.

## Ask
The words come from a cooking app: people search for recipes.

::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} What do I get, what do I give back? | "The first letters. The best 3 words." | `suggest(start, limit)`
{hot} What does "best" mean? | "Searched most often. Same number: by alphabet." | an order rule that may change
{good} Where do the words come from? | "Every search counts one up." | `add(word)` also learns
{good} Capital letters? | "Make no difference." | turn into small letters once, at the door
{tcp} How many words? | "Some 100,000, in memory." | no database
{warm} Typing mistakes? | "Not now." | leave out
::

## Name: how do you find all words that begin with "pa"?
::stack Three ideas
cols: idea | looks for "pa" | remark
{hot} A list, test each word | all 100,000 words, after each key | simple, fine for 500 words
{warm} A sorted list, binary search | about 17 steps to the first "pa" word | good, but a new word must be squeezed in
{good} A **trie** | 2 steps, one for each letter | new words are easy too
::

A **trie** (say "try") is a tree of letters. Each node has one child per next letter. A node that ends a word knows how often this word was searched.

::tree Five words. The red way is "pas"
start
  p*
    a*
      n: pan, 4
      s*
        t
          a: pasta, 9
            ... salad: pasta salad, 5
          r
            y: pastry, 2
    i
      ... zza: pizza, 7
::

To answer "pas" you walk P, A, S. Then you collect every word **below** this node: pasta 9, pasta salad 5, pastry 2. The words pan and pizza are never touched.

## Draw
::uml The classes
Suggester:hl@0,0.3 | - trie: Trie | - order: Comparator | + add(word) | + suggest(start, limit): List
Trie:new@1.8,0.3 | - root: Node | + add(word) | + below(start): List
Node:new@3.4,0.3 | - next: Map of letter to Node | - word: String or nothing | - count: int
interface Comparator:ok@0,2 | + compare(a, b): int
record Suggestion@1.8,2 | + word: String | + count: int
Suggester *--> 1 Trie
Suggester --> 1 Comparator: sorts with
Trie *--> 1 Node
Node *--> 0..* Node: next
Trie ..> Suggestion: gives
::

Two jobs, two places. The **trie** knows which words match. The **order** says which are best. "Most searched first" today, "newest first" or "vegetarian first" tomorrow: only the order object changes. Both languages have a ready interface for this. In Java it is `Comparator`, in Python a key function. That is the [Strategy](strategy.html) pattern without a new class.

::useq Somebody has typed "pas"
Screen | s: Suggester | t: Trie
0>1: suggest("pas", 3)
1>2: below("pas")
2>2: walk p, a, s
2>2: collect all words below
2-->1: pasta 9, pasta salad 5, pastry 2
1>1: sort, take 3
1-->0: pasta, pasta salad, pastry
::

## Write
```java
import java.util.*;

record Suggestion(String word, int count) { }

class Trie {
    private static class Node {
        final Map<Character, Node> next = new HashMap<>();
        String word;                                      // null = no word ends here
        int count;
    }
    private final Node root = new Node();

    void add(String word) {
        Node n = root;
        for (char letter : word.toCharArray())
            n = n.next.computeIfAbsent(letter, x -> new Node());
        n.word = word;
        n.count++;
    }
    List<Suggestion> below(String start) {
        Node n = root;
        for (char letter : start.toCharArray()) {
            n = n.next.get(letter);
            if (n == null) return List.of();              // nobody begins like this
        }
        List<Suggestion> found = new ArrayList<>();
        collect(n, found);
        return found;
    }
    private void collect(Node n, List<Suggestion> found) {
        if (n.word != null) found.add(new Suggestion(n.word, n.count));
        for (Node child : n.next.values()) collect(child, found);
    }
}

class Suggester {
    private final Trie trie = new Trie();
    private final Comparator<Suggestion> order;

    Suggester(Comparator<Suggestion> order) { this.order = order; }

    synchronized void add(String word) {
        String clean = clean(word);
        if (!clean.isEmpty()) trie.add(clean);
    }
    synchronized List<String> suggest(String start, int limit) {
        return trie.below(clean(start)).stream()
            .sorted(order).limit(limit).map(Suggestion::word).toList();
    }
    private static String clean(String s) { return s.strip().toLowerCase(Locale.ROOT); }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from threading import Lock

@dataclass(frozen=True)
class Suggestion:
    word: str
    count: int

class Node:
    def __init__(self) -> None:
        self.next: dict[str, Node] = {}
        self.word: str | None = None  # None = no word ends here
        self.count = 0

class Trie:
    def __init__(self) -> None:
        self._root = Node()

    def add(self, word: str) -> None:
        n = self._root
        for letter in word:
            n = n.next.setdefault(letter, Node())
        n.word = word
        n.count += 1

    def below(self, start: str) -> list[Suggestion]:
        n = self._root
        for letter in start:
            if letter not in n.next:
                return []  # nobody begins like this
            n = n.next[letter]
        found: list[Suggestion] = []
        self._collect(n, found)
        return found

    def _collect(self, n: Node, found: list[Suggestion]) -> None:
        if n.word is not None:
            found.append(Suggestion(n.word, n.count))
        for child in n.next.values():
            self._collect(child, found)

Order = Callable[[Suggestion], tuple]

class Suggester:
    def __init__(self, order: Order) -> None:
        self._trie = Trie()
        self._order = order
        self._lock = Lock()

    def add(self, word: str) -> None:
        clean = word.strip().lower()
        if clean:
            with self._lock:
                self._trie.add(clean)

    def suggest(self, start: str, limit: int) -> list[str]:
        with self._lock:
            found = self._trie.below(start.strip().lower())
        return [s.word for s in sorted(found, key=self._order)[:limit]]
```

The demo makes two suggesters with the same words and two different orders.

```java
Comparator<Suggestion> byAlphabet = Comparator.comparing(Suggestion::word);
Comparator<Suggestion> mostSearched =
    Comparator.comparingInt(Suggestion::count).reversed().thenComparing(byAlphabet);

Map<String, Integer> searches = new LinkedHashMap<>();
searches.put("pan", 4);
searches.put("Pasta", 9);
searches.put("pasta salad", 5);
searches.put("pastry", 2);
searches.put("pizza", 7);

Suggester best = new Suggester(mostSearched), sorted = new Suggester(byAlphabet);
searches.forEach((word, times) -> {
    for (int i = 0; i < times; i++) { best.add(word); sorted.add(word); }
});
System.out.println("pas -> " + String.join(", ", best.suggest("pas", 3)));
System.out.println("P   -> " + String.join(", ", best.suggest("P", 3)));
System.out.println("P   -> " + String.join(", ", sorted.suggest("P", 3)) + " (alphabet)");
System.out.println("x   -> " + best.suggest("x", 3).size() + " words");
for (int i = 0; i < 9; i++) best.add("pastry");
System.out.println("pas -> " + String.join(", ", best.suggest("pas", 3)));
```
```python
def by_alphabet(s: Suggestion) -> tuple:
    return (s.word,)

def most_searched(s: Suggestion) -> tuple:
    return (-s.count, s.word)

searches = {"pan": 4, "Pasta": 9, "pasta salad": 5, "pastry": 2, "pizza": 7}

best, by_name = Suggester(most_searched), Suggester(by_alphabet)
for word, times in searches.items():
    for _ in range(times):
        best.add(word)
        by_name.add(word)
print("pas -> " + ", ".join(best.suggest("pas", 3)))
print("P   -> " + ", ".join(best.suggest("P", 3)))
print("P   -> " + ", ".join(by_name.suggest("P", 3)) + " (alphabet)")
print(f"x   -> {len(best.suggest('x', 3))} words")
for _ in range(9):
    best.add("pastry")
print("pas -> " + ", ".join(best.suggest("pas", 3)))
```
```text
pas -> pasta, pasta salad, pastry
P   -> pasta, pizza, pasta salad
P   -> pan, pasta, pasta salad (alphabet)
x   -> 0 words
pas -> pastry, pasta, pasta salad
```

## Change: "one letter is slow"
For "pas" there are three words below the node. For "p" there may be 8,000, and people type one letter all the time. Collecting and sorting 8,000 words after a key is too much. The trick: each node **remembers its best three**.

::stack Two ways to answer
cols: | collect when asked | remember the best 3 in each node
{tcp} Reading "p" | walk 1 step, collect 8,000, sort | walk 1 step, done
{tcp} Adding a word | walk, count up | walk, count up, and look at the best 3 of each node on the way
{tcp} Memory | small | a little list in every node
{good} Take it when | few words, many changes | much more reading than writing
::

Reading becomes cheap and writing a bit more expensive. For a search box this is right, because people read after every key and add only once.

## Change: threads
Many threads read, few write. With one simple lock all readers wait for each other. Two better ways:

::stack Many readers, few writers
cols: way | how it works | price
{good} Read-write lock | readers may enter together, a writer enters alone | a writer may have to wait
{good} Build new, then swap | collect new words, build a second trie every few minutes, swap one reference | new words appear a little later, twice the memory for a moment
::

The second way is used a lot in practice: nobody needs a new word in the suggestions within the same second.

::stack What else the interviewer may ask
cols: new wish | what changes
{tcp} Remove a word | take the word out of its node, and delete empty nodes on the way back
{tcp} Typing mistakes | while walking, allow one wrong letter: try the other children too
{tcp} Personal suggestions | a second small trie for each person, mix both lists
::

## How to say it
> "The words are stored in a trie, so finding all words with the same beginning costs one step per letter. The trie only finds. An order object decides which are best, so the rule can change. If single letters are too slow, each node keeps its best three. Writers are rare, so I use a read-write lock, or build a new trie and swap it."

## The official words
| They say | It means |
| **Autocomplete, typeahead** | The usual names for such suggestions |
| **Prefix** | The letters at the beginning, such as "pas" |
| **Prefix tree** | Another name for the trie |
| **Top k** | The best few, here the best 3 |
| **Ranking** | The rule for what comes first |
| **Read-heavy** | Much more reading than writing |
| **Precompute** | Prepare the answer before somebody asks |

!! A trie finds all words with the same beginning in one step per letter.
!! Finding and ordering are two jobs. Keep the order rule outside.
!! Much reading, little writing: prepare the answer while writing.

?? What does a node of the trie know?
Its children by next letter, and if a word ends there, the word and how often it was searched.
?? Why is the order not inside the trie?
The order is a rule that may change. The trie stays the same if tomorrow the newest words come first.
?? Why is the first letter the slowest input?
Nearly all words hang below one letter, so many must be collected and sorted. Remembering the best three in each node solves it.
?? When is a simple list good enough?
With a few hundred words. Testing each of them after a key takes no time that anybody notices.
?? How do you avoid that readers wait for each other?
Use a read-write lock, or build a new trie in the background and swap it in.
