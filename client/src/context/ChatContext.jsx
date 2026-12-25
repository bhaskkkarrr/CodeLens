import { useContext, useState } from "react";
import { createContext } from "react";
import { useAuth } from "./AuthContext";
import { useGithub } from "./GitHubContext";
import { axiosInstance } from "../services/axiosInstance";
import toast from "react-hot-toast";
import { useNavigate } from "react-router";

const ChatContext = createContext();
export const ChatProvider = ({ children }) => {
  const { token } = useAuth();
  const { selectedRepository } = useGithub();
  const [allChats, setAllChats] = useState(null);
  const [isGettingAllChats, setIsGettingAllChats] = useState(true);
  const [selectedChat, setSelectedChat] = useState(null);
  const [selectedChatMessages, setSelectedChatMessages] = useState(null);
  const navigate = useNavigate();

  const getAllChats = async () => {
    //   try {
    //     const res = await axiosInstance.get("/api/chat/chats", {
    //       headers: { Authorization: `Bearer ${token}` },
    //     });

    //     setAllChats(res.data.conversations);
    //   } catch (error) {
    //     if (!error?.response?.data?.message === "no conversations started yet") {
    //       toast.error(
    //         error?.response?.data?.message ||
    //         error?.response ||
    //         "Something went wrong",
    //       );
    //     }
    //   } finally {
    //     setIsGettingAllChats(false);
    //   }
  };

  // const getConversation = async (id) => {
  //   try {
  //     const currentChat = await axiosInstance.get(`/api/chat/c/${id}`, {
  //       headers: {
  //         Authorization: `Bearer ${token}`,
  //       },
  //     });
  //     if (currentChat.data.success) {
  //       setSelectedChat(currentChat.data.conversation);
  //       setSelectedChatMessages(currentChat.data.conversation.messages);
  //     }
  //   } catch (error) {
  //     toast.error(
  //       error?.response?.data?.message ||
  //       error?.response ||
  //       "Something went wrong",
  //     );
  //     navigate("/repositories");
  //   }
  // };

  const ask_question = async (query) => {
    //   try {
    //     const response = await axiosInstance.post(
    //       "/api/rag/ask-question",
    //       {
    //         query,
    //         repoId: selectedChat.githubRepoId,
    //         chatCode: selectedChat.chatCode,
    //       },
    //       {
    //         headers: {
    //           Authorization: `Bearer ${token}`,
    //         },
    //       },
    //     );

    //     console.log("Answer:", response.data);

    //     if (!response.data.success) {
    //       toast.error(response.data.message || "Failed to generate AI response");
    //       return;
    //     }

    //     const newMessage = {
    //       question: query,
    //       answer: response.data.answer,
    //       sources: response.data.source || [],
    //       createdAt: new Date().toISOString(),
    //     };

    //     setSelectedChatMessages((prevMessages) => [
    //       ...(prevMessages || []),
    //       newMessage,
    //     ]);
    //   } catch (error) {
    //     console.error("Ask question error:", error);

    //     toast.error(error?.response?.data?.message || "Something went wrong");

    //     throw error;
    //   }
  };

  const getConversation = async (repoId) => {
    try {
      if (!repoId) {
        return toast.error("Repo Id is required")
      }
      const res = await axiosInstance.get(`/api/chat/c/${repoId}`, { headers: { Authorization: `Bearer ${token}` } })
      console.log("Chat Res", res.data)
      if (res.data.success) {
        setSelectedChat(res.data.conversation)
        navigate(`/c/${res.data.conversation.repositoryId}`)
      }
      console.log("Selected Chat", selectedChat)

    } catch (error) {
      const errorMessage = error?.response?.data?.message || error?.response || "Something went wrong"
      toast.error(errorMessage);
    }

  }

  console.log("Chat", selectedChat);
  return (
    <ChatContext.Provider
      value={{
        getAllChats,
        allChats,
        setAllChats,
        isGettingAllChats,
        getConversation,
        selectedChat,
        ask_question,
        selectedChatMessages,
        setSelectedChatMessages,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  return useContext(ChatContext);
};
